import {
  lstat,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  realpath,
  rm,
  symlink,
  writeFile
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { botOwnSkillFolders, botOwnSkillsView, linkBotOwnSkills } from './bot-own-skills'
import { makeTestBot } from './bot.test-fixture'
import { useBotToolCredentialsRoot } from './bot-tool-credentials'
import { readBotShareable } from './sharing/bot-share-sources'

const skillDoc = (name: string, body = 'Steps.'): string =>
  `---\nname: ${name}\ndescription: Skill ${name}\n---\n${body}\n`

async function writeText(root: string, rel: string, text: string): Promise<void> {
  const full = join(root, ...rel.split('/'))
  await mkdir(join(full, '..'), { recursive: true })
  await writeFile(full, text, 'utf8')
}

describe('bot own skills', () => {
  let root: string
  let home: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'orca-bot-own-skills-test-'))
    home = join(root, 'bot-home')
    useBotToolCredentialsRoot(join(root, 'credentials'))
    await writeText(home, 'SOUL.md', '# Bot\n')
  })

  afterEach(async () => {
    useBotToolCredentialsRoot(null)
    await rm(root, { recursive: true, force: true })
  })

  it('links each skills/<name> into .agents/skills for Pi and leaves user files alone', async () => {
    await writeText(home, 'skills/triage/SKILL.md', skillDoc('triage'))
    await writeText(home, '.agents/skills/own/SKILL.md', skillDoc('own'))

    await linkBotOwnSkills(home, { agent: 'pi', platform: process.platform })

    expect((await lstat(join(home, '.agents/skills/triage'))).isSymbolicLink()).toBe(true)
    expect(await realpath(join(home, '.agents/skills/triage'))).toBe(
      await realpath(join(home, 'skills/triage'))
    )
    expect(await readFile(join(home, '.agents/skills/own/SKILL.md'), 'utf8')).toContain('own')
    expect(await lstat(join(home, '.claude')).catch(() => null)).toBeNull()
  })

  it("removes its links to a deleted skill, never a user's link or folder", async () => {
    const linkType = process.platform === 'win32' ? 'junction' : 'dir'
    await writeText(home, 'skills/kept/SKILL.md', skillDoc('kept'))
    await writeText(home, 'skills/gone/SKILL.md', skillDoc('gone'))
    await linkBotOwnSkills(home, { agent: 'pi' })
    await symlink(join(root, 'nowhere'), join(home, '.claude/skills/theirs'), linkType)
    await writeText(home, '.agents/skills/own/SKILL.md', skillDoc('own'))

    await rm(join(home, 'skills/gone'), { recursive: true })
    await linkBotOwnSkills(home, { agent: 'pi' })

    expect(await lstat(join(home, '.agents/skills/gone')).catch(() => null)).toBeNull()
    expect((await lstat(join(home, '.agents/skills/kept'))).isSymbolicLink()).toBe(true)
    expect((await lstat(join(home, '.claude/skills/theirs'))).isSymbolicLink()).toBe(true)
    expect(await readFile(join(home, '.agents/skills/own/SKILL.md'), 'utf8')).toContain('own')

    await rm(join(home, 'skills'), { recursive: true })
    await linkBotOwnSkills(home, { agent: 'pi' })

    expect(await readdir(join(home, '.claude/skills'))).toEqual(['theirs'])
    expect(await readdir(join(home, '.agents/skills'))).toEqual(['own'])
  })

  it('reports Pi as the folder that loads each own skill in Settings and Share', async () => {
    await writeText(home, 'skills/triage/SKILL.md', skillDoc('triage'))
    await linkBotOwnSkills(home, { agent: 'pi' })

    const view = await botOwnSkillsView(home)
    expect(view.skills).toEqual([
      {
        name: 'triage',
        description: 'Skill triage',
        folder: await realpath(join(home, 'skills/triage')),
        loadedBy: ['agents']
      }
    ])
    expect(view.agentOnly).toEqual([])

    const bot = makeTestBot({ id: 'bot-pi', name: 'Pi Bot', agent: 'pi' })
    const shareable = await readBotShareable({ bot, home, automations: [] })
    expect(
      shareable.skills.map((skill) => ({ name: skill.name, homePath: skill.homePath }))
    ).toEqual([{ name: 'triage', homePath: 'skills/triage' }])
    expect(shareable.leftOut.filter((entry) => entry.kind === 'skill')).toEqual([])
  })
})

describe('botOwnSkillFolders', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'orca-bot-own-skill-folders-test-'))
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('hands an agent only the real skill folders under skills/, never a link out of the home', async () => {
    const home = join(root, 'bot-home')
    await writeText(home, 'skills/mac-control/SKILL.md', skillDoc('mac-control'))
    await writeText(home, 'skills/notes/README.md', 'Not a skill\n')
    await writeText(root, 'outside/external/SKILL.md', skillDoc('external'))
    await symlink(
      join(root, 'outside/external'),
      join(home, 'skills/external'),
      process.platform === 'win32' ? 'junction' : 'dir'
    )

    expect(await botOwnSkillFolders(home)).toEqual([
      await realpath(join(home, 'skills/mac-control'))
    ])
  })
})

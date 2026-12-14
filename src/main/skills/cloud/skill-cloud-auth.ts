import type {
  SkillCloudOperation,
  SkillCloudOptions
} from '../../../shared/skills/sharing/skill-cloud-contract'

export async function runSkillCloudOperation<T>(_input: {
  userDataPath: string
  options: SkillCloudOptions
  operation(token: string, apiUrl: string): Promise<T>
}): Promise<SkillCloudOperation<T>> {
  return { status: 'unconfigured', message: 'Cloud sharing is disabled in Pih.' }
}

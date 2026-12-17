export const DEPARTMENTS = [
  '진료부',
  '간호부',
  '재활치료센터',
  '원무과',
  '심사팀',
  '영양팀',
  '시설 미화팀',
  '환자안전전담',
  '감염관리실',
  '약제과',
  '임상병리실',
  '영상검사실',
  '사회사업실'
]

export const JOBS = [
  '의사',
  '간호사(RN)',
  '간호조무사(AN)',
  '물리치료사(PT)',
  '작업치료사(OT)',
  '언어재활사',
  '방사선사',
  '임상병리사',
  '약사',
  '사회복지사',
  '영양사',
  '조리원',
  '원무행정',
  '심사/청구',
  '시설관리',
  '미화'
]

export const DOC_TEMPLATES = {
  consent: '1t9FK54inmCx6RLAMxnvvwOVEG8O9MB6DZkSS-KVRNOI',
  training: '1uQvHrouIG94qp-txtvDrwu1n1F_cu_52QaYg7b9emVU',
  privacy: '13b98fzAIaf1UtNVmlqqBFyLWQPMDmlnheIKp4jDBoUk',
  resignation: '1RZL9NZKAOHarK2mlo0BI9dqljcN7jasJVZ-gtNUzSDk',
  securityOff: '1HHaNxruT-k21ftyt1IAJzf6sq0q0n6yaODCX19stLjs'
}

export const createSignToken = () => (
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}${Math.random().toString(36).slice(2, 10)}`
)

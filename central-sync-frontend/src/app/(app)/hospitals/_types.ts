export interface HospitalFormState {
  hospitalCode: string;
  hospitalName: string;
  region: string;
  appVersion: string;
  agentApiUrl: string;
  apiKey: string;
  isActive: boolean;
}

export const emptyHospitalForm: HospitalFormState = {
  hospitalCode: '',
  hospitalName: '',
  region: '',
  appVersion: 'v1.0.0',
  agentApiUrl: 'http://localhost:4001',
  apiKey: '',
  isActive: true,
};

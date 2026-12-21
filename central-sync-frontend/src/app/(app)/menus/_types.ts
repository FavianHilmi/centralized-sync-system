export interface MenuFormState {
  menuCode: string;
  name: string;
  path: string;
  icon: string;
}

export const emptyMenuForm: MenuFormState = {
  menuCode: '',
  name: '',
  path: '',
  icon: '',
};

export interface MenuBulkConfirmState {
  action: 'deactivate' | 'reactivate';
  uuids: string[];
}

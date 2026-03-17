export type SalesStatus = 
  | 'Novo lead' 
  | 'Mensagem enviada' 
  | 'Aguardando resposta' 
  | 'Em negociação' 
  | 'Pediu reuniao com a Pati' 
  | 'Fechado'
  | 'Não se interessou';

export type UserRole = 'admin' | 'representative';

export interface Representative {
  uid: string;
  registrationDate: string;
  fullName: string;
  cpf: string;
  address: string;
  birthDate: string;
  pixKey: string;
  whatsapp: string;
  email: string;
  instagram?: string;
  currencyPreference?: 'BRL' | 'USD';
  photoUrl?: string;
  role: UserRole;
  active: boolean;
  isSigned?: boolean;
  signedAt?: string;
  signatureUrl?: string;
}

export interface Client {
  id?: string;
  representativeId: string;
  clientName: string;
  companyName: string;
  instagram: string;
  whatsapp: string;
  site: string;
  logoUrl: string;
  email: string;
  address: string;
  planType: 'mensal' | 'anual';
  currency: 'BRL' | 'USD';
  installmentValue: number;
  setupFee: number;
  dueDate: string;
  contractDate: string;
  observations: string;
  status: SalesStatus;
  nextActionDate: string;
  nextActionDescription: string;
  createdAt: string;
  renewalFixedValue?: number;
}

export type CommissionType = 'venda_inicial' | 'recorrencia';

export interface Commission {
  id?: string;
  representativeId: string;
  clientId: string;
  clientName: string;
  currency: 'BRL' | 'USD';
  commissionValue: number;
  installmentValue: number;
  paymentDate: string;
  status: 'Pendente' | 'Pago' | 'Cancelado';
  createdAt: string;
  type: CommissionType;
  installmentNumber?: number; // 1 or 2 for initial sale
}

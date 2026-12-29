import { AcademySupportContact } from '@/types/profile';

export const academySupportContact: AcademySupportContact = {
  phone: '+91 95392 67730',
  whatsapp: '+91 95392 67730',
  email: 'info@gccacademy.in',
  officeHours: 'By appointment — contact the academy first',
  isDemo: false,
};

export function paymentInstructionsFor(playerId: string): readonly string[] {
  return [
    'Pay the academy office directly by cash or approved bank transfer.',
    `Mention the player ID ${playerId} with every payment.`,
    'Payment confirmation is recorded by academy accounts.',
  ];
}

import type { ResellerPhoneChallengePurpose, ResellerPhoneSendResponse } from '@misebako/sdk/schemas'

type Mode = 'bind' | 'rebind'

interface PhoneVerificationState {
  step: ResellerPhoneChallengePurpose
  callingCode: string
  phoneNumber: string
  challenge: ResellerPhoneSendResponse | null
  code: string
  rebindTicket: string | null
  cooldown: number
}

type Action =
  | { type: 'reset'; mode: Mode }
  | { type: 'configure'; callingCode: string; verified: boolean }
  | { type: 'callingCode' | 'phoneNumber' | 'code'; value: string }
  | { type: 'sent'; challenge: ResellerPhoneSendResponse }
  | { type: 'changeNumber' | 'tick' }
  | { type: 'verifiedOld'; ticket: string }

export function initialPhoneVerification(mode: Mode): PhoneVerificationState {
  return {
    step: mode === 'rebind' ? 'rebind_old' : 'bind',
    callingCode: '86',
    phoneNumber: '',
    challenge: null,
    code: '',
    rebindTicket: null,
    cooldown: 0,
  }
}

export function reducePhoneVerification(state: PhoneVerificationState, action: Action): PhoneVerificationState {
  switch (action.type) {
    case 'reset': return initialPhoneVerification(action.mode)
    case 'configure': return { ...state, callingCode: action.callingCode, step: state.step === 'bind' && action.verified ? 'rebind_old' : state.step }
    case 'callingCode':
    case 'phoneNumber': return state.challenge || state.step === 'rebind_old' ? state : { ...state, [action.type]: action.value }
    case 'sent': return action.challenge.purpose !== state.step ? state : { ...state, challenge: action.challenge, code: '', cooldown: action.challenge.cooldownSeconds }
    case 'code': return state.challenge ? { ...state, code: action.value } : state
    case 'changeNumber': return state.step === 'rebind_old' ? state : { ...state, challenge: null, code: '' }
    case 'verifiedOld': return state.step !== 'rebind_old' ? state : { ...state, step: 'rebind_new', rebindTicket: action.ticket, challenge: null, code: '', phoneNumber: '', cooldown: 0 }
    case 'tick': return { ...state, cooldown: Math.max(0, state.cooldown - 1) }
  }
}

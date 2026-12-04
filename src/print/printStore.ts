import { createChoiceStore } from '@/chrome/choiceStore'
import {
  applyPrintChoice,
  type PrintChoice,
  readPrintChoice,
  storePrintChoice
} from './printChoice'

// The one print store; PrintSwitch and every PrintedImage read it.
export const printStore = createChoiceStore<PrintChoice>({
  read: () => readPrintChoice(),
  write: (choice) => storePrintChoice(choice),
  apply: (choice) => applyPrintChoice(choice)
})

export const getPrintServerSnapshot = (): PrintChoice =>
  'on'

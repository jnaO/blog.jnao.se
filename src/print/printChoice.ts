// localStorage key holding 'off'; on is no key.
export const PRINT_KEY = 'print'

export type PrintChoice = 'on' | 'off'

export function parsePrintChoice(
  raw: string | null | undefined
): PrintChoice {
  return raw === 'off' ? 'off' : 'on'
}

// Sets <html data-print="off">; on removes it.
export function applyPrintChoice(
  choice: PrintChoice,
  doc: Document = document
) {
  const root = doc.documentElement
  if (choice === 'on') root.removeAttribute('data-print')
  else root.setAttribute('data-print', 'off')
}

// On when storage is unavailable.
export function readPrintChoice(
  storage?: Pick<Storage, 'getItem'>
): PrintChoice {
  try {
    return parsePrintChoice(
      (storage ?? localStorage).getItem(PRINT_KEY)
    )
  } catch {
    return 'on'
  }
}

export function storePrintChoice(
  choice: PrintChoice,
  storage?: Pick<Storage, 'setItem' | 'removeItem'>
) {
  try {
    const s = storage ?? localStorage
    if (choice === 'on') s.removeItem(PRINT_KEY)
    else s.setItem(PRINT_KEY, 'off')
  } catch {
    // Storage is blocked.
  }
}

// Inline <head> script, run by Document.tsx through headScript.ts. For
// a stored off it does what applyPrintChoice does;
// printChoice.test.ts runs both.
export const printScript = `(function(){try{if(localStorage.getItem(${JSON.stringify(
  PRINT_KEY
)})==="off")document.documentElement.setAttribute("data-print","off")}catch(e){}})()`

export const AI_DISCLAIMER =
  "This assistant provides general health information only. It does not provide a medical diagnosis, does not prescribe medication, and does not replace a qualified healthcare professional. If you may be experiencing an emergency, contact your local emergency services immediately.";

const RED_FLAG_PATTERNS: RegExp[] = [
  /\b(chest pain|pressure in (my|the) chest|heart attack)\b/i,
  /\b(trouble breathing|difficulty breathing|can't breathe|cannot breathe|shortness of breath)\b/i,
  /\b(stroke|face drooping|slurred speech|arm weakness|sudden numbness)\b/i,
  /\b(severe bleeding|bleeding won't stop|heavy bleeding)\b/i,
  /\b(unconscious|fainted|loss of consciousness|passed out)\b/i,
  /\b(seizure|convulsion)\b/i,
  /\b(suicidal|want to die|kill myself|self harm|self-harm)\b/i,
  /\b(severe allergic reaction|anaphylaxis|throat swelling)\b/i,
  /\b(severe head injury|head trauma)\b/i,
];

export function detectEmergency(text: string): boolean {
  return RED_FLAG_PATTERNS.some((pattern) => pattern.test(text));
}

export function emergencyResponse(): { reply: string; suggestedDepartment: null; emergency: true } {
  return {
    emergency: true,
    suggestedDepartment: null,
    reply:
      "Your message may describe a medical emergency. Please seek urgent medical help now. Contact your local emergency services or go to the nearest emergency department immediately. If someone is with you, ask them to help you get emergency care right now. CareSync's assistant cannot diagnose conditions or provide emergency treatment.",
  };
}

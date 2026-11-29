export interface CredentialTemplate {
  id: string
  name: string
  description: string
  accent: string
  accentSoft: string
}

export const credentialTemplates: CredentialTemplate[] = [
  {
    id: 'default',
    name: 'Default PDF',
    description: 'Built-in certificate layout. The recipient name is sized to fit its slot.',
    accent: '#5c4632',
    accentSoft: '#ece2d2',
  },
]

export function getTemplate(id: string): CredentialTemplate | undefined {
  return credentialTemplates.find((t) => t.id === id)
}

/** Resolve template from ID, returning a sensible fallback when the ID doesn't match any builtin. */
export function resolveTemplate(id: string): CredentialTemplate {
  return (
    getTemplate(id) ?? {
      id,
      name: id.toLowerCase().startsWith('custom-') ? 'Custom PDF' : 'Default',
      description: id.toLowerCase().startsWith('custom-') ? 'Custom uploaded PDF template' : '',
      accent: id.toLowerCase().startsWith('custom-') ? '#2563eb' : '#5c4632',
      accentSoft: id.toLowerCase().startsWith('custom-') ? '#dbeafe' : '#ece2d2',
    }
  )
}

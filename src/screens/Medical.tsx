/** The medical-insurance question, shared by Settings and first-time setup. */

import type { MedicalDraft } from '../lib/medicalForm'
import { DateField, MoneyField, SelectField } from '../ui/fields'

export function MedicalFields({ draft, onChange, currency, error }: { draft: MedicalDraft; onChange: (d: MedicalDraft) => void; currency: string; error?: string }) {
  const set = <K extends keyof MedicalDraft>(k: K) => (v: MedicalDraft[K]) => onChange({ ...draft, [k]: v })
  return (
    <div className="space-y-4">
      <SelectField
        label="Is your medical insurance covered (e.g. by your scholarship)?"
        value={draft.coverage}
        onChange={set('coverage')}
        options={[
          { value: 'covered', label: 'Yes, fully covered' },
          { value: 'partly', label: 'Partly: I pay a share' },
          { value: 'self', label: 'No, I pay it myself' },
        ]}
      />
      {draft.coverage !== 'covered' && (
        <>
          <MoneyField label={draft.coverage === 'partly' ? 'Your share' : 'Cost'} value={draft.amount} onChange={set('amount')} currency={currency} error={error} />
          <DateField label="Next payment due" value={draft.dueDate} onChange={set('dueDate')} />
          <SelectField
            label="How often?"
            value={draft.repeat}
            onChange={set('repeat')}
            options={[
              { value: 'yearly', label: 'Once a year' },
              { value: 'monthly', label: 'Every month' },
            ]}
          />
          <p className="text-sm text-slate-500">
            It's added as a bill. If it's due after your next income, a savings goal is added too, so the payment doesn't
            come as a surprise.
          </p>
        </>
      )}
    </div>
  )
}

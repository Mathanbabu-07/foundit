const STEPS = [
  'Submitted',
  'Review',
  'Accepted',
  'Question',
  'Answer',
  'Approved',
  'Returned',
];

export default function ClaimStepper({ activeStep = 1 }) {
  return (
    <ol className="claim-stepper claim-stepper--seven" aria-label="Claim verification steps">
      {STEPS.map((label, idx) => {
        const step = idx + 1;
        const done = step < activeStep;
        const current = step === activeStep;
        return (
          <li
            key={label}
            className={`claim-stepper__step ${done ? 'claim-stepper__step--done' : ''} ${current ? 'claim-stepper__step--current' : ''}`}
            aria-current={current ? 'step' : undefined}
          >
            <span className="claim-stepper__dot">{step}</span>
            <span className="claim-stepper__label">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

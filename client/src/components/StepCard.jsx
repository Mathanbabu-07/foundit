export default function StepCard({ stepNumber, title, description }) {
  return (
    <div className="step-item">
      <span className="step-item__number">Step {stepNumber}</span>
      <h3 className="step-item__title">{title}</h3>
      <p className="step-item__body">{description}</p>
    </div>
  );
}

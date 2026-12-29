import { Link } from 'react-router-dom';

const VARIANT_MAP = {
  primary: 'btn--primary',
  secondary: 'btn--secondary',
  accent: 'btn--secondary',
  outline: 'btn--outline',
  destructive: 'btn--danger',
  danger: 'btn--danger',
  'danger-outline': 'btn--danger-outline',
  ghost: 'btn--ghost',
};

export default function Button({
  variant = 'primary',
  size = 'md',
  to,
  href,
  className = '',
  children,
  ...props
}) {
  const variantClass = VARIANT_MAP[variant] || VARIANT_MAP.primary;
  const classes = [
    'btn',
    variantClass,
    size !== 'md' ? `btn--${size}` : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {children}
      </Link>
    );
  }

  if (href) {
    return (
      <a href={href} className={classes} {...props}>
        {children}
      </a>
    );
  }

  return (
    <button type={props.type || 'button'} className={classes} {...props}>
      {children}
    </button>
  );
}

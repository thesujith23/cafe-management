import { AlertCircle } from 'lucide-react';

/**
 * One shape for every "this did not work" moment in the café room and the booking
 * form: an icon, a short title, one plain sentence, and the way out of the problem.
 * A bare sentence in red was the old behaviour and told a guest nothing about what
 * to do next.
 */
const CafeNotice = ({
  icon: Icon = AlertCircle,
  title,
  children,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  compact = false,
}) => (
  <div className={`cafe-notice${compact ? ' is-compact' : ''}`} role="alert">
    <span className="cafe-notice-icon" aria-hidden="true"><Icon size={compact ? 17 : 20} /></span>
    <div className="cafe-notice-copy">
      <h3>{title}</h3>
      {children ? <p>{children}</p> : null}
    </div>
    {(actionLabel || secondaryLabel) ? (
      <div className="cafe-notice-actions">
        {actionLabel ? (
          <button type="button" className="cafe-notice-primary" onClick={onAction}>{actionLabel}</button>
        ) : null}
        {secondaryLabel ? (
          <button type="button" className="cafe-notice-secondary" onClick={onSecondary}>{secondaryLabel}</button>
        ) : null}
      </div>
    ) : null}
  </div>
);

export default CafeNotice;

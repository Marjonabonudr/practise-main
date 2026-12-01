import React from 'react';
import Icon from '../ui/Icon';
import './ProblemCard.css';

const STATUS_META = {
  open: { label: 'Ochiq', pill: 'pill--open' },
  progress: { label: 'Jarayonda', pill: 'pill--progress' },
  resolved: { label: 'Hal qilindi', pill: 'pill--resolved' },
};

const ProblemCard = ({ title, description, responsible, status = 'open', deadline }) => {
  const meta = STATUS_META[status] || { label: status, pill: 'pill--neutral' };

  return (
    <article className={`card problem-card problem-card--${status}`}>
      <div className="problem-card__head">
        <h4 className="problem-card__title">{title}</h4>
        <span className={`pill pill--dot ${meta.pill}`}>{meta.label}</span>
      </div>

      <p className="problem-card__desc">{description}</p>

      <div className="problem-card__foot">
        <span className="problem-card__meta">
          <Icon name="user" size={13} />
          <span>{responsible}</span>
        </span>
        <span className="problem-card__meta u-mono">
          <Icon name="calendar" size={13} />
          <span>{deadline}</span>
        </span>
      </div>
    </article>
  );
};

export default ProblemCard;

import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export const BrandMark: React.FC = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="2" width="9" height="9" fill="#2b251f" />
    <rect x="13" y="2" width="9" height="9" fill="none" stroke="#2b251f" strokeWidth="1.75" />
    <rect x="2" y="13" width="9" height="9" fill="none" stroke="#2b251f" strokeWidth="1.75" />
    <polygon points="13,13 22,13 13,22" fill="#2b251f" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <polyline points="20 6 9 17 4 12" />
  </svg>
);

export const ExternalLinkIcon: React.FC<IconProps> = ({ size = 11 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

export const ShieldIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <polygon points="5 3 19 12 5 21 5 3" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <rect x="6" y="4" width="4" height="16" />
    <rect x="14" y="4" width="4" height="16" />
  </svg>
);

export const InfoIcon: React.FC<IconProps> = ({ size = 14 }) => (
  <svg className="icon" style={{ width: size, height: size }} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export const NavCalendarIcon: React.FC = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

export const NavBookIcon: React.FC = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

export const NavCardIcon: React.FC = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="2" y="5" width="20" height="14" rx="2" />
    <line x1="2" y1="10" x2="22" y2="10" />
  </svg>
);

export const NavTargetIcon: React.FC = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

export const NavMoreIcon: React.FC = () => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
    <line x1="4" y1="8" x2="20" y2="8" />
    <line x1="4" y1="16" x2="20" y2="16" />
  </svg>
);

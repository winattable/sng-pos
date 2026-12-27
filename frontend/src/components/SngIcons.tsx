import React from 'react';

interface IconProps {
  className?: string;
  size?: number;
}

export const SngMenuStaggeredIcon: React.FC<IconProps> = ({ className = '', size = 23 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M3.5 7H20.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M3.5 12H15.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M3.5 17H10" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

export const SngNavHomeIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M11.2 3.4C11.65 3 12.35 3 12.8 3.4L20.6 10.2C21.2 10.7 20.85 11.7 20.05 11.7H19V19.4C19 20.3 18.3 21 17.4 21H14.4V15.6C14.4 14.8 13.75 14.2 13 14.2H11C10.25 14.2 9.6 14.8 9.6 15.6V21H6.6C5.7 21 5 20.3 5 19.4V11.7H3.95C3.15 11.7 2.8 10.7 3.4 10.2Z" />
  </svg>
);

export const SngNavCustomersIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 11.2C13.55 11.2 14.8 9.95 14.8 8.4C14.8 6.85 13.55 5.6 12 5.6C10.45 5.6 9.2 6.85 9.2 8.4C9.2 9.95 10.45 11.2 12 11.2Z" />
    <path d="M7.3 18.8C7.3 15.9 9.4 13.8 12 13.8C14.6 13.8 16.7 15.9 16.7 18.8C16.7 19.4 16.2 19.8 15.6 19.8H8.4C7.8 19.8 7.3 19.4 7.3 18.8Z" />
    <path d="M6.2 12.2C7.35 12.2 8.25 11.3 8.25 10.15C8.25 9 7.35 8.1 6.2 8.1C5.05 8.1 4.15 9 4.15 10.15C4.15 11.3 5.05 12.2 6.2 12.2Z" />
    <path d="M2.6 18.5C2.6 16.1 4.15 14.5 6.2 14.5C6.9 14.5 7.5 14.7 8 15C6.9 15.9 6.2 17.3 6.2 18.8V19.4H3.5C3 19.4 2.6 19 2.6 18.5Z" />
    <path d="M17.8 12.2C18.95 12.2 19.85 11.3 19.85 10.15C19.85 9 18.95 8.1 17.8 8.1C16.65 8.1 15.75 9 15.75 10.15C15.75 11.3 16.65 12.2 17.8 12.2Z" />
    <path d="M21.4 18.5C21.4 16.1 19.85 14.5 17.8 14.5C17.1 14.5 16.5 14.7 16 15C17.1 15.9 17.8 17.3 17.8 18.8V19.4H20.5C21 19.4 21.4 19 21.4 18.5Z" />
  </svg>
);

export const SngCubeIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M12 2.8L20 7.2V16.8L12 21.2L4 16.8V7.2Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4.2 7.3L12 11.8L19.8 7.3"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M12 11.8V21" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="12" cy="6.4" r="1.15" fill="currentColor" />
  </svg>
);

export const SngNavMoreIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="4.5" y="4.5" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
    <rect x="13.5" y="4.5" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
    <rect x="4.5" y="13.5" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
    <rect x="13.5" y="13.5" width="6" height="6" rx="1.2" stroke="currentColor" strokeWidth="1.9" />
  </svg>
);

export const SngTrendArrowIcon: React.FC<IconProps> = ({ className = '', size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M3.5 17L9.5 11L13.5 15L20.5 7.5"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M15 7.5H20.5V13"
      stroke="currentColor"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const SngReceiptSmallIcon: React.FC<IconProps> = ({ className = '', size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M5 3.5C5 2.7 5.7 2 6.5 2H17.5C18.3 2 19 2.7 19 3.5V21.5L16.7 19.8L14.4 21.5L12 19.8L9.6 21.5L7.3 19.8L5 21.5ZM8.5 7.2V8.8H15.5V7.2ZM8.5 11.2V12.8H15.5V11.2ZM8.5 15.2V16.8H13V15.2Z" />
  </svg>
);

export const SngReceiptOutlineIcon: React.FC<IconProps> = ({ className = '', size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M5.5 3L7.7 4.8L9.9 3L12 4.8L14.1 3L16.3 4.8L18.5 3V21L16.3 19.2L14.1 21L12 19.2L9.9 21L7.7 19.2L5.5 21Z"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M9 9H15M9 12.2H15M9 15.4H12.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const SngFlameIcon: React.FC<IconProps> = ({ className = '', size = 19 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12.6 2.2C12.6 2.2 17.8 6.1 17.8 11.8C17.8 12.5 17.7 13.1 17.5 13.7C18.1 12.9 18.4 11.8 18.4 10.6C19.8 12 20.5 13.8 20.5 15.5C20.5 19.4 17 22 12.2 22C7.2 22 3.8 18.7 3.8 14.2C3.8 10.4 6.4 7.4 8.2 5.6C8.4 7.1 9.1 8.2 9.9 8.8C9.8 6.2 11.1 3.7 12.6 2.2ZM12.2 19.5C14.1 19.5 15.5 18.1 15.5 16.1C15.5 14.3 14.3 12.7 12.4 11.4C11.9 13.1 10.6 14 9.5 15.1C9.1 15.5 8.9 16.1 8.9 16.7C8.9 18.3 10.3 19.5 12.2 19.5Z" />
  </svg>
);

export const SngCutleryIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M6.5 2.5V8.5C6.5 9.3 7.1 10 7.9 10.2V21C7.9 21.6 8.4 22 9 22C9.6 22 10.1 21.6 10.1 21V10.2C10.9 10 11.5 9.3 11.5 8.5V2.5C11.5 2.1 11.1 1.8 10.7 1.8C10.3 1.8 10 2.1 10 2.5V6.8H9.5V2.5C9.5 2.1 9.3 1.8 9 1.8C8.7 1.8 8.5 2.1 8.5 2.5V6.8H8V2.5C8 2.1 7.7 1.8 7.3 1.8C6.9 1.8 6.5 2.1 6.5 2.5Z" />
    <path d="M16.5 2C14.9 2 14 4.2 14 7.5V12.5C14 13.3 14.6 14 15.4 14H15.9V21C15.9 21.6 16.4 22 17 22C17.6 22 18.1 21.6 18.1 21V3.2C18.1 2.4 17.4 2 16.5 2Z" />
  </svg>
);

export const SngTablesIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M6.8 11.2H17.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M9.6 11.2V18.2M14.4 11.2V18.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M3.2 6.8L4.4 14.2H8.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4.4 14.2L3.8 18.2M7.4 14.2V18.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M20.8 6.8L19.6 14.2H15.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M19.6 14.2L20.2 18.2M16.6 14.2V18.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
  </svg>
);

export const SngChefHatIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M6.8 14.8V13.6C4.9 13.3 3.6 11.7 3.6 9.8C3.6 7.8 5.2 6.2 7.2 6.2C7.5 6.2 7.8 6.2 8.1 6.3C8.8 4.6 10.3 3.5 12 3.5C13.7 3.5 15.2 4.6 15.9 6.3C16.2 6.2 16.5 6.2 16.8 6.2C18.8 6.2 20.4 7.8 20.4 9.8C20.4 11.7 19.1 13.3 17.2 13.6V14.8"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M6.5 14.8H17.5V19.4C17.5 20 17 20.5 16.4 20.5H7.6C7 20.5 6.5 20 6.5 19.4Z"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path d="M6.8 17.8H17.2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const SngClockIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.9" />
    <path d="M12 7.2V12.2L15.4 14.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const SngGrowthBarsIcon: React.FC<IconProps> = ({ className = '', size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <rect x="4" y="14" width="4" height="8" rx="1.5" fill="currentColor" />
    <rect x="10" y="11" width="4" height="11" rx="1.5" fill="currentColor" />
    <rect x="16" y="8" width="4" height="14" rx="1.5" fill="currentColor" />
    <path d="M4.5 11L10.5 6.5L13.5 8.2L19.2 3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M15.2 3H19.5V7.3" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

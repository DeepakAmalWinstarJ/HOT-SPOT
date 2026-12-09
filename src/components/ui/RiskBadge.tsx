import React from 'react';
import { ShieldCheck, ShieldAlert, AlertTriangle } from 'lucide-react';
import type { RiskLevel } from '@shared/types';

interface RiskBadgeProps {
  level: RiskLevel;
  size?: 'sm' | 'md';
}

const CONFIG: Record<
  RiskLevel,
  { label: string; classes: string; icon: React.FC<{ className?: string }> }
> = {
  low: {
    label: 'Low Risk',
    classes: 'bg-[#DCE9DF] text-[#123F32] border-[#21865B]/30',
    icon: ShieldCheck,
  },
  medium: {
    label: 'Medium Risk',
    classes: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: AlertTriangle,
  },
  high: {
    label: 'High Risk',
    classes: 'bg-red-50 text-red-800 border-red-300',
    icon: ShieldAlert,
  },
};

export const RiskBadge: React.FC<RiskBadgeProps> = ({ level, size = 'sm' }) => {
  const cfg = CONFIG[level] ?? CONFIG.medium;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border font-semibold ${cfg.classes} ${
        size === 'sm' ? 'px-2.5 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      }`}
    >
      <Icon className={size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5'} />
      {cfg.label}
    </span>
  );
};

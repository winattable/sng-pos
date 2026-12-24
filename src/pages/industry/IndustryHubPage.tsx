import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { BUSINESS_TYPES, type BusinessTypeCode } from '../../types/sng';
import { HubTabs } from './hubKit';
import { GymHub } from './GymHub';
import { JewelleryHub } from './JewelleryHub';
import { BooksHub } from './BooksHub';
import { FootwearHub } from './FootwearHub';
import { GeneralStoreHub } from './GeneralStoreHub';
import { BakeryHub } from './BakeryHub';
import { SalonHub } from './SalonHub';
import { ElectronicsHub } from './ElectronicsHub';

export const IndustryHubPage: React.FC<{ businessType: BusinessTypeCode }> = ({ businessType }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const meta = BUSINESS_TYPES[businessType];
  const tabs = meta.hubTabs;

  const rawTab = searchParams.get('tab') ?? '0';
  const asIndex = Number(rawTab);
  const activeTabObj =
    Number.isInteger(asIndex) && asIndex >= 0 && asIndex < tabs.length
      ? tabs[asIndex]
      : tabs.find((t) => t.key === rawTab) ?? tabs[0];
  const activeKey = activeTabObj?.key ?? '';

  const setTab = (key: string) => {
    const idx = tabs.findIndex((t) => t.key === key);
    setSearchParams({ tab: String(idx >= 0 ? idx : 0) }, { replace: true });
  };

  return (
    <div className="space-y-4 sng-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-bold tracking-[-0.3px]">{meta.displayName}</h1>
          <p className="text-[13px] text-[var(--sng-text-secondary)]">{meta.tagline}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/industry-config')}
          className="min-h-[42px] px-4 rounded-full border border-[var(--sng-border)] bg-[var(--sng-surface)] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-[var(--sng-surface-muted)]"
        >
          <Settings size={15} /> {meta.shortLabel} Config
        </button>
      </div>

      {tabs.length > 0 && <HubTabs tabs={tabs} active={activeKey} onChange={setTab} />}

      {businessType === 'GYM_FITNESS' && <GymHub tab={activeKey} />}
      {businessType === 'JEWELLERY' && <JewelleryHub tab={activeKey} />}
      {businessType === 'BOOKS_STATIONERY' && <BooksHub tab={activeKey} />}
      {businessType === 'FOOTWEAR' && <FootwearHub tab={activeKey} />}
      {businessType === 'GENERAL_STORE' && <GeneralStoreHub tab={activeKey} />}
      {businessType === 'BAKERY_SWEETS' && <BakeryHub tab={activeKey} />}
      {businessType === 'SALON_SPA' && <SalonHub tab={activeKey} />}
      {businessType === 'ELECTRONICS_MOBILE' && <ElectronicsHub tab={activeKey} />}
    </div>
  );
};

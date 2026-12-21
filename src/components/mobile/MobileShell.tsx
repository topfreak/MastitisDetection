import { CalendarCheck, History, Home, PlusCircle } from 'lucide-react';
import type {
  CMTRecord,
  CMTScore,
  CowRecord,
  FollowUpAction,
  MilkReading,
  MilkReadingInput,
  MilkingSession,
  MobileScreen,
  MobileTab,
  QuarterKey,
  UserRole,
} from '../../types/mastitis.ts';
import { M1TodayView } from './M1TodayView.tsx';
import { M2CowDetailView } from './M2CowDetailView.tsx';
import { M3DailyInputView } from './M3DailyInputView.tsx';
import { M4CmtFormView } from './M4CmtFormView.tsx';
import { MobileHerdView, MobileHistoryView } from './HerdAndHistoryViews.tsx';

interface MobileShellProps {
  userRole: UserRole;
  cows: CowRecord[];
  readingsLog: MilkReading[];
  cmtLog: CMTRecord[];
  activeThreshold: number;
  screen: MobileScreen;
  selectedCowId: string | null;
  onChangeTab: (tab: MobileTab) => void;
  onSelectCow: (cowId: string) => void;
  onOpenCmtForm: (cowId: string) => void;
  onBackFromDetail: () => void;
  onBackFromCmt: () => void;
  onSubmitReading: (
    cowId: string,
    reading: MilkReadingInput,
    meta: { date: string; session: MilkingSession }
  ) => void;
  onSaveCmt: (
    cowId: string,
    quarters: Record<QuarterKey, CMTScore>,
    followUp: FollowUpAction,
    note: string
  ) => void;
  onAddCow: (payload: {
    id: string;
    name: string;
    group: string;
    lactationStage: string;
  }) => string | null;
}

const NAV_ITEMS: { tab: MobileTab; label: string; icon: typeof Home }[] = [
  { tab: 'hari-ini', label: 'Hari Ini', icon: Home },
  { tab: 'kawanan', label: 'Kawanan', icon: CalendarCheck },
  { tab: 'input', label: 'Input', icon: PlusCircle },
  { tab: 'riwayat', label: 'Riwayat', icon: History },
];

export function MobileShell({
  userRole,
  cows,
  readingsLog,
  cmtLog,
  activeThreshold,
  screen,
  selectedCowId,
  onChangeTab,
  onSelectCow,
  onOpenCmtForm,
  onBackFromDetail,
  onBackFromCmt,
  onSubmitReading,
  onSaveCmt,
  onAddCow,
}: MobileShellProps) {
  const activeCow =
    cows.find((c) => c.id === selectedCowId) ?? cows.find((c) => c.id === 'C0693') ?? cows[0];

  const currentTab: MobileTab =
    screen === 'M1' || screen === 'M2' || screen === 'M4'
      ? 'hari-ini'
      : screen === 'kawanan'
        ? 'kawanan'
        : screen === 'M3'
          ? 'input'
          : 'riwayat';

  return (
    <div className="flex min-h-[calc(100vh-57px)] w-full flex-col bg-slate-50">
      {/* Native full-width mobile body */}
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pt-4 pb-24">
        {screen === 'M1' && (
          <M1TodayView
            cows={cows}
            activeThreshold={activeThreshold}
            onSelectCow={onSelectCow}
            onGoInput={() => onChangeTab('input')}
          />
        )}
        {screen === 'M2' && activeCow && (
          <M2CowDetailView
            cow={activeCow}
            activeThreshold={activeThreshold}
            onBack={onBackFromDetail}
            onRecordCmt={onOpenCmtForm}
          />
        )}
        {screen === 'M3' && (
          <M3DailyInputView
            cows={cows}
            activeThreshold={activeThreshold}
            onSubmitReading={onSubmitReading}
            onOpenDetail={onSelectCow}
          />
        )}
        {screen === 'M4' && activeCow && (
          <M4CmtFormView
            cow={activeCow}
            userRole={userRole}
            onBack={onBackFromCmt}
            onSaveCmt={onSaveCmt}
          />
        )}
        {screen === 'kawanan' && (
          <MobileHerdView
            cows={cows}
            activeThreshold={activeThreshold}
            onSelectCow={onSelectCow}
            onAddCow={onAddCow}
          />
        )}
        {screen === 'riwayat' && (
          <MobileHistoryView readingsLog={readingsLog} cmtLog={cmtLog} />
        )}
      </main>

      {/* Fixed native bottom navigation bar (>= 48px touch targets) */}
      <nav
        aria-label="Navigasi bawah Mode Kandang"
        className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 px-2 py-1.5">
          {NAV_ITEMS.map(({ tab, label, icon: Icon }) => {
            const active = currentTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onChangeTab(tab)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold transition focus-visible:outline-2 focus-visible:outline-teal-700 ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

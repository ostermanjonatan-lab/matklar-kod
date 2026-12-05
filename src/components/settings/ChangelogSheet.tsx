import React from 'react';
import { InfoSheet } from './InfoSheet';
import { CHANGELOG } from '../../data/changelog';
import { formatDayMonth } from '../../utils/mealPlanDates';

/** What has changed in the app, one entry per day, newest first. */
export const ChangelogSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <InfoSheet title="Nyheter" onClose={onClose}>
    <div className="divide-y divide-[#EBE7DF]">
      {CHANGELOG.map((entry) => (
        <section key={entry.date} className="py-3">
          <h3 className="flex items-baseline justify-between gap-3">
            <span className="font-semibold text-stone-900">{formatDayMonth(entry.date)}</span>
            <span className="text-xs text-stone-500">Version {entry.version}</span>
          </h3>
          <p className="mt-1 text-sm text-stone-700 leading-relaxed">{entry.text}</p>
        </section>
      ))}
    </div>
  </InfoSheet>
);

import React from 'react';
import type { DocSection } from '../types/brica';

interface DocViewerProps {
  file: string;
  date: string;
  docTitle: string;
  docSubtitle?: string;
  sections: DocSection[];
}

export function DocViewer({ file, date, docTitle, docSubtitle, sections }: DocViewerProps) {
  return (
    <>
      <div className="pb-4 border-b border-border-subtle flex flex-col gap-1">
        <span className="font-mono text-mono-sm text-on-surface-variant">
          {file} · {date}
        </span>
        <h3 className="font-headline text-headline-md text-on-surface">{docTitle}</h3>
        {docSubtitle && (
          <p className="font-body text-body-md text-on-surface-variant">{docSubtitle}</p>
        )}
      </div>

      {sections.map((sec, idx) => (
        <section key={idx} className="flex flex-col gap-2">
          <h4 className="font-headline text-title-md text-on-surface">{sec.heading}</h4>
          {sec.paragraphs?.map((p, pIdx) => (
            <p key={pIdx} className="font-body text-body-md text-on-surface leading-relaxed">
              {p}
            </p>
          ))}
          {sec.table && sec.table.length > 0 && (
            <div className="overflow-x-auto border border-border-subtle rounded mt-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-surface">
                  <tr>
                    {sec.table[0].map((col, cIdx) => (
                      <th
                        key={cIdx}
                        className="px-3 py-2 font-label text-label-sm text-on-surface-variant"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sec.table.slice(1).map((row, rIdx) => (
                    <tr key={rIdx} className="border-t border-border-subtle">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3 py-2 tabular-nums ${
                            cIdx === 0
                              ? 'font-mono text-mono-sm text-on-surface-variant'
                              : 'font-body text-body-md text-on-surface'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}
    </>
  );
}

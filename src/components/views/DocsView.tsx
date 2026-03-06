'use client';

import { FileText } from 'lucide-react';

export function DocsView() {
  return (
    <div className="flex-1 flex items-center justify-center p-6">
      <div className="text-center">
        <FileText className="w-12 h-12 text-mc-accent mx-auto mb-4 opacity-50" />
        <h2 className="text-xl font-semibold text-mc-text mb-2">Docs</h2>
        <p className="text-sm text-mc-text-secondary">Coming Soon</p>
      </div>
    </div>
  );
}

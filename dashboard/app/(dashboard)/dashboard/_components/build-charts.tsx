'use client';
import { useMemo } from 'react';
import { BarChart3 } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { Iteration } from '@/types/factory';

const RechartsWrapper = dynamic(() => import('./recharts-wrapper'), { ssr: false, loading: () => <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">Loading chart...</div> });

export default function BuildCharts({ iterations }: { iterations: Iteration[] }) {
  const chartData = useMemo(() => {
    return (iterations ?? [])?.map?.((iter: any) => ({
      name: `Iter ${iter?.iterationNumber ?? 0}`,
      pass: iter?.p6PassCount ?? 0,
      fail: iter?.p6FailCount ?? 0,
      corrections: iter?.p7Corrections ?? 0,
      cost: Number((iter?.costUsd ?? 0)?.toFixed?.(3) ?? 0),
      tokens: Math.round((iter?.tokensUsed ?? 0) / 1000),
    })) ?? [];
  }, [iterations]);

  return (
    <div className="bg-card rounded-xl p-5 border border-border" style={{ boxShadow: 'var(--shadow-sm)' }}>
      <h3 className="text-sm font-medium flex items-center gap-2 mb-4">
        <BarChart3 className="w-4 h-4 text-primary" />
        Validation Results by Iteration
      </h3>
      {(chartData?.length ?? 0) === 0 ? (
        <p className="text-xs text-muted-foreground py-8 text-center">No iteration data available</p>
      ) : (
        <div className="h-64">
          <RechartsWrapper data={chartData} />
        </div>
      )}
    </div>
  );
}

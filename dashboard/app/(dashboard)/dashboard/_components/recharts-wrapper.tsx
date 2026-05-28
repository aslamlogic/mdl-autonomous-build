'use client';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend } from 'recharts';

export default function RechartsWrapper({ data }: { data: any[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data ?? []} margin={{ top: 5, right: 10, left: 0, bottom: 20 }}>
        <XAxis
          dataKey="name"
          tickLine={false}
          tick={{ fontSize: 10, fill: 'hsl(215, 20.2%, 55.1%)' }}
          label={{ value: 'Iteration', position: 'insideBottom', offset: -15, style: { textAnchor: 'middle', fontSize: 11, fill: 'hsl(215, 20.2%, 55.1%)' } }}
        />
        <YAxis
          tickLine={false}
          tick={{ fontSize: 10, fill: 'hsl(215, 20.2%, 55.1%)' }}
          label={{ value: 'Count', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fontSize: 11, fill: 'hsl(215, 20.2%, 55.1%)' } }}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'hsl(222.2, 84%, 6.5%)',
            border: '1px solid hsl(217.2, 32.6%, 17.5%)',
            borderRadius: '8px',
            fontSize: 11,
          }}
        />
        <Legend verticalAlign="top" wrapperStyle={{ fontSize: 11 }} />
        <Bar dataKey="pass" fill="#7ee787" name="P6 Pass" radius={[3, 3, 0, 0]} />
        <Bar dataKey="fail" fill="#ff7b72" name="P6 Fail" radius={[3, 3, 0, 0]} />
        <Bar dataKey="corrections" fill="#d29922" name="P7 Fixes" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

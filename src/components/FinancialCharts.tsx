"use client";

import {
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line,
} from "recharts";

const COLORS = ["#145C43", "#C5A46D", "#87A98C", "#123D32", "#E8F4EC"];

export default function FinancialCharts({
  lang,
  months,
  totals,
}: {
  lang: "bm" | "en";
  months: { label: string; homestay: number; rental: number; expense: number }[];
  totals: { homestay: number; rental: number; utility: number; expenses: number };
}) {
  const L = (bm: string, en: string) => (lang === "en" ? en : bm);
  const incomeVsExpense = months.map((m) => ({ label: m.label, income: m.homestay + m.rental, expense: m.expense }));
  const incomeDistribution = [
    { name: L("Homestay", "Homestay"), value: totals.homestay },
    { name: L("Sewa", "Rental"), value: totals.rental },
    { name: L("Utiliti", "Utility"), value: totals.utility },
  ].filter((d) => d.value > 0);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card p-5">
        <h3 className="mb-4 font-bold text-[#123D32]">{L("Pendapatan vs Perbelanjaan (12 bulan)", "Income vs Expenses (12 months)")}</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={incomeVsExpense}>
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip formatter={(v: number) => `RM${v.toFixed(2)}`} />
            <Legend />
            <Bar name={L("Pendapatan", "Income")} dataKey="income" fill="#145C43" radius={[3, 3, 0, 0]} />
            <Bar name={L("Perbelanjaan", "Expenses")} dataKey="expense" fill="#C5A46D" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-5">
        <h3 className="mb-4 font-bold text-[#123D32]">{L("Pendapatan Bulanan", "Monthly Income")}</h3>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={months}>
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip formatter={(v: number) => `RM${v.toFixed(2)}`} />
            <Legend />
            <Line name={L("Homestay", "Homestay")} type="monotone" dataKey="homestay" stroke="#145C43" strokeWidth={2} />
            <Line name={L("Sewa", "Rental")} type="monotone" dataKey="rental" stroke="#C5A46D" strokeWidth={2} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="card p-5">
        <h3 className="mb-4 font-bold text-[#123D32]">{L("Agihan Pendapatan", "Income Distribution")}</h3>
        {incomeDistribution.length === 0 ? (
          <p className="py-12 text-center text-sm text-gray-400">{L("Tiada data pendapatan.", "No income data.")}</p>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={incomeDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} innerRadius={50} paddingAngle={3}>
                {incomeDistribution.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => `RM${v.toFixed(2)}`} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        )}
      </div>

      <div className="card p-5">
        <h3 className="mb-4 font-bold text-[#123D32]">{L("Perbelanjaan Bulanan", "Monthly Expenses")}</h3>
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={months}>
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} />
            <Tooltip formatter={(v: number) => `RM${v.toFixed(2)}`} />
            <Bar name={L("Perbelanjaan", "Expenses")} dataKey="expense" fill="#D64545" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

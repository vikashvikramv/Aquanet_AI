import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, BarChart, Bar, Legend
} from "recharts";

const SST_DATA = [
  { day: "Mon", sst: 26.8, chl: 3.2 },
  { day: "Tue", sst: 27.1, chl: 3.6 },
  { day: "Wed", sst: 27.4, chl: 4.0 },
  { day: "Thu", sst: 27.2, chl: 3.8 },
  { day: "Fri", sst: 27.6, chl: 4.3 },
  { day: "Sat", sst: 27.3, chl: 4.1 },
  { day: "Sun", sst: 27.5, chl: 4.5 },
];

const SPECIES_DATA = [
  { species: "Sardine", probability: 78 },
  { species: "Mackerel", probability: 62 },
  { species: "Tuna", probability: 45 },
  { species: "Prawn", probability: 38 },
  { species: "Anchovy", probability: 55 },
];

const WEATHER_DATA = [
  { time: "06:00", wind: 12, wave: 1.2 },
  { time: "09:00", wind: 14, wave: 1.4 },
  { time: "12:00", wind: 18, wave: 1.8 },
  { time: "15:00", wind: 16, wave: 1.6 },
  { time: "18:00", wind: 13, wave: 1.3 },
  { time: "21:00", wind: 10, wave: 1.0 },
];

const CustomTooltip = ({ active, payload, label, color }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{
      background: "#0b1220",
      border: `1px solid ${color || "#38bdf8"}40`,
      borderRadius: 8,
      padding: "8px 12px",
      fontFamily: "'Outfit', sans-serif",
      fontSize: 13,
    }}>
      <div style={{ color: "#64748b", marginBottom: 4 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.name} style={{ color: p.color, fontWeight: 600 }}>
          {p.name}: {p.value}{p.name === "sst" ? "°C" : p.name === "chl" ? " mg/m³" : ""}
        </div>
      ))}
    </div>
  );
};

export function SSTChart({ data = SST_DATA }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
        <defs>
          <linearGradient id="sstGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis dataKey="day" tick={{ fill: "#475569", fontSize: 11, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <YAxis domain={[25, 30]} tick={{ fill: "#475569", fontSize: 10, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip color="#38bdf8" />} />
        <Area type="monotone" dataKey="sst" stroke="#38bdf8" strokeWidth={2} fill="url(#sstGrad)" dot={{ fill: "#38bdf8", r: 3 }} name="sst" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function ChlorophyllChart({ data = SST_DATA }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
        <defs>
          <linearGradient id="chlGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#2dd4bf" stopOpacity={0.3} />
            <stop offset="95%" stopColor="#2dd4bf" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis dataKey="day" tick={{ fill: "#475569", fontSize: 11, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: "#475569", fontSize: 10, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip color="#2dd4bf" />} />
        <Area type="monotone" dataKey="chl" stroke="#2dd4bf" strokeWidth={2} fill="url(#chlGrad)" dot={{ fill: "#2dd4bf", r: 3 }} name="chl" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function SpeciesChart({ data = SPECIES_DATA }) {
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={data} layout="vertical" margin={{ top: 0, right: 20, bottom: 0, left: 50 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={false} />
        <XAxis type="number" domain={[0, 100]} tick={{ fill: "#475569", fontSize: 10, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} unit="%" />
        <YAxis type="category" dataKey="species" tick={{ fill: "#94a3b8", fontSize: 11, fontFamily: "Outfit" }} axisLine={false} tickLine={false} />
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            return (
              <div style={{ background: "#0b1220", border: "1px solid #38bdf840", borderRadius: 8, padding: "8px 12px", fontFamily: "'Outfit', sans-serif", fontSize: 13 }}>
                <div style={{ color: "#a3e635", fontWeight: 700 }}>{payload[0]?.payload.species}</div>
                <div style={{ color: "#94a3b8" }}>Probability: <strong style={{ color: "#38bdf8" }}>{payload[0]?.value}%</strong></div>
              </div>
            );
          }}
        />
        <Bar dataKey="probability" fill="#38bdf8" radius={[0, 4, 4, 0]}
          label={{ position: "right", fill: "#64748b", fontSize: 10, fontFamily: "Space Mono", formatter: (v) => `${v}%` }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function WeatherChart({ data = WEATHER_DATA }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <BarChart data={data} margin={{ top: 5, right: 5, bottom: 0, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis dataKey="time" tick={{ fill: "#475569", fontSize: 11, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: "#475569", fontSize: 10, fontFamily: "Space Mono" }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip color="#fbbf24" />} />
        <Bar dataKey="wind" fill="#fbbf24" radius={[3, 3, 0, 0]} name="wind" opacity={0.8} />
        <Bar dataKey="wave" fill="#38bdf8" radius={[3, 3, 0, 0]} name="wave" opacity={0.8} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default SSTChart;

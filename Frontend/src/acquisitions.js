import React from 'react';
import {
  Chart as ChartJS,
  ArcElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Pie, Radar } from 'react-chartjs-2';

ChartJS.register(
  ArcElement,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend
);

const pieSegments = [
  { label: 'Verduras', value: 25, color: '#0072B2', detail: 'Variar colores y tipos de vegetales.' },
  { label: 'Frutas', value: 25, color: '#E69F00', detail: 'Priorizar fruta entera según el plan.' },
  { label: 'Cereales integrales', value: 25, color: '#009E73', detail: 'Avena, maíz integral o arroz integral.' },
  { label: 'Alimentos proteicos', value: 25, color: '#D55E00', detail: 'Alternar legumbres, huevo, pescado u otras fuentes.' },
];

const pieData = {
  labels: pieSegments.map(({ label }) => label),
  datasets: [
    {
      label: 'Proporción ilustrativa del plato',
      data: pieSegments.map(({ value }) => value),
      backgroundColor: pieSegments.map(({ color }) => color),
      borderColor: '#FFFFFF',
      borderWidth: 4,
      hoverOffset: 8,
    },
  ],
};

const micronutrientMetrics = [
  { label: 'Vit. C', name: 'Vitamina C', intake: '68 mg', target: '75 mg', coverage: 91 },
  { label: 'Calcio', name: 'Calcio', intake: '820 mg', target: '1,000 mg', coverage: 82 },
  { label: 'Hierro', name: 'Hierro', intake: '13.5 mg', target: '18 mg', coverage: 75 },
  { label: 'Folato', name: 'Folato', intake: '352 µg DFE', target: '400 µg DFE', coverage: 88 },
  { label: 'Vit. D', name: 'Vitamina D', intake: '9 µg', target: '15 µg', coverage: 60 },
  { label: 'Potasio', name: 'Potasio', intake: '2,028 mg', target: '2,600 mg', coverage: 78 },
];

const radarData = {
  labels: micronutrientMetrics.map(({ label }) => label),
  datasets: [
    {
      label: 'Cobertura de meta individual',
      data: micronutrientMetrics.map(({ coverage }) => coverage),
      backgroundColor: 'rgba(79, 128, 96, 0.2)',
      borderColor: '#4F8060',
      pointBackgroundColor: '#294D38',
      pointBorderColor: '#FFFFFF',
      pointHoverBackgroundColor: '#FFFFFF',
      pointHoverBorderColor: '#294D38',
      borderWidth: 2,
    },
  ],
};

export default function GraficosNutricion({ darkMode }) {
  const textColor = darkMode ? '#C6D6C7' : '#4A5C4D';
  const gridColor = darkMode ? '#465949' : '#D8E3D5';
  const radarOptions = {
    maintainAspectRatio: false,
    scales: {
      r: {
        min: 0,
        max: 100,
        ticks: { stepSize: 20, backdropColor: 'transparent', color: textColor, callback: (value) => `${value}%` },
        pointLabels: { color: textColor, font: { size: 12 } },
        grid: { color: gridColor },
        angleLines: { color: gridColor },
      },
    },
    plugins: {
      legend: { labels: { usePointStyle: true, color: textColor } },
      tooltip: { callbacks: { label: (context) => `Cobertura de meta: ${context.raw}%` } },
    },
  };

  return (
    <section className="nutrition-charts" aria-label="Gráficos de nutrición">
      <article className="nutrition-chart-card">
        <h2>Distribución por grupo de alimentos</h2>
        <p>Ejemplo visual de 4 grupos que completan el plato (100%); no es una prescripción individual.</p>
        <div className="pie-content">
          <div className="nutrition-chart pie-chart">
            <Pie
              data={{
                ...pieData,
                datasets: pieData.datasets.map((dataset) => ({
                  ...dataset,
                  borderColor: darkMode ? '#1F2F24' : '#FFFFFF',
                })),
              }}
              role="img"
              aria-label="Gráfico circular con cuatro grupos de alimentos, cada uno representa 25 por ciento."
              options={{
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { label: (context) => `${context.label}: ${context.raw}%` } },
                },
              }}
            />
          </div>
          <ul className="pie-breakdown" aria-label="Detalle de los grupos del gráfico">
            {pieSegments.map((segment) => (
              <li key={segment.label}>
                <span className="pie-swatch" style={{ backgroundColor: segment.color }} aria-hidden="true" />
                <div>
                  <div className="pie-item-heading"><strong>{segment.label}</strong><b>{segment.value}%</b></div>
                  <p>{segment.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="pie-footnote">Como referencia visual general, frutas y verduras juntas representan la mitad del plato; el resto se divide aquí en cereales y alimentos proteicos. Ajustar la composición a la valoración nutricional.</p>
      </article>
      <article className="nutrition-chart-card">
        <h2>Cobertura de micronutrientes</h2>
        <p>Ingesta estimada frente a metas individuales · % de adecuación</p>
        <div className="radar-content">
          <div className="nutrition-chart radar-chart">
            <Radar
              data={radarData}
              options={radarOptions}
              role="img"
              aria-label="Gráfico radar de cobertura de vitamina C, calcio, hierro, folato, vitamina D y potasio respecto a metas individuales."
            />
          </div>
          <ul className="radar-breakdown" aria-label="Ingesta estimada y meta usada por micronutriente">
            {micronutrientMetrics.map((metric) => (
              <li key={metric.name}>
                <div className="radar-metric-heading"><strong>{metric.name}</strong><b>{metric.coverage}%</b></div>
                <p>{metric.intake} <span>/ {metric.target}</span></p>
              </li>
            ))}
          </ul>
        </div>
        <p className="radar-footnote">Metas y consumos de demostración, no valores recomendados. En atención clínica, establecer la referencia según edad, sexo, condición fisiológica y valoración nutricional.</p>
      </article>
    </section>
  );
}

'use client';

import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  RadarController
} from 'chart.js';
import { Radar } from 'react-chartjs-2';

ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  RadarController
);

interface RadarChartProps {
  labels: string[];
  actualData: number[];
  targetData: number[];
}

export default function RadarChart({ labels, actualData, targetData }: RadarChartProps) {
  const data = {
    labels: labels.length ? labels : ['Sin Datos'],
    datasets: [
      {
        label: 'Madurez Actual',
        data: actualData.length ? actualData : [0],
        backgroundColor: 'rgba(56, 114, 196, 0.4)', // Hex blue
        borderColor: 'rgba(56, 114, 196, 1)',
        borderWidth: 2,
        pointBackgroundColor: 'rgba(56, 114, 196, 1)',
      },
      {
        label: 'Objetivo',
        data: targetData.length ? targetData : [5],
        backgroundColor: 'rgba(0, 0, 0, 0)', 
        borderColor: 'rgba(150, 150, 150, 0.5)',
        borderWidth: 1,
        borderDash: [5, 5],
        pointBackgroundColor: 'transparent',
        pointBorderColor: 'transparent',
      },
    ],
  };

  const options = {
    scales: {
      r: {
        min: 0,
        max: 5,
        ticks: { stepSize: 1, backdropColor: 'transparent', color: '#666' },
        grid: { color: 'rgba(150, 150, 150, 0.2)' },
        pointLabels: { color: '#333', font: { size: 12, weight: 'bold' as const } },
        angleLines: { color: 'rgba(150, 150, 150, 0.2)' },
      },
    },
    plugins: {
      legend: {
        display: false, // Hidden to match exactly the style of the screenshot
      },
    },
    maintainAspectRatio: false,
  };

  return <Radar data={data} options={options} />;
}

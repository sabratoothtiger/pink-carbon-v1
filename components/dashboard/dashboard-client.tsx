'use client';

import { useState } from 'react';
import { Chart } from 'primereact/chart';
import { Card } from 'primereact/card';
import { Badge } from 'primereact/badge';
import { Dropdown } from 'primereact/dropdown';
import { format } from 'date-fns';
import { useTheme } from '@/lib/theme';

interface DashboardData {
  totalItems: number;
  activeItems: number;
  completedItems: number;
  averageProcessingTime: number;
  statusDistribution: Array<{ statusName: string; count: number; color: string }>;
  dailyVolume: Array<{ date: string; received: number; completed: number }>;
  yearlyVolume: Array<{ year: number; count: number }>;
  recentActivity: Array<{
    id: string;
    identifier: string;
    action: string;
    timestamp: Date;
  }>;
  queueMetrics: {
    totalInQueue: number;
    oldestItem: number; // days
    receivedPercentage: number; // percentage of active items that are received
  };
}

interface DashboardClientProps {
  initialData: DashboardData;
  allYears: number[];
  accountId: string;
}

export default function DashboardClient({ initialData, allYears, accountId }: DashboardClientProps) {
  const [selectedYear, setSelectedYear] = useState<number | undefined>(undefined);
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(false);
  const { theme } = useTheme();
  // Chart.js draws to a canvas, so it can't read CSS variables; pick colors per theme.
  const textColor = theme === 'light' ? '#475569' : '#94a3b8';
  const gridColor = theme === 'light' ? 'rgba(15, 23, 42, 0.08)' : 'rgba(148, 163, 184, 0.15)';
  const sliceBorder = theme === 'light' ? '#ffffff' : '#0f172a';

  const yearOptions = [
    { label: 'All Years', value: undefined },
    ...allYears.map(year => ({ label: year.toString(), value: year }))
  ];

  const handleYearChange = async (value: number | undefined) => {
    setSelectedYear(value);
    setLoading(true);
    try {
      // Make API call to filter data by year
      const response = await fetch(`/api/dashboard/${accountId}?year=${value || ''}`);
      if (response.ok) {
        const filteredData = await response.json();
        setData(filteredData);
      }
    } catch (error) {
      console.error('Error filtering data:', error);
    } finally {
      setLoading(false);
    }
  };

  // Chart configurations
  const pieChartData = {
    labels: data.statusDistribution.map(s => s.statusName),
    datasets: [{
      data: data.statusDistribution.map(s => s.count),
      backgroundColor: data.statusDistribution.map(s => s.color),
      borderWidth: 2,
      borderColor: sliceBorder
    }]
  };

  const lineChartData = {
    labels: data.dailyVolume.map(d => d.date),
    datasets: [
      {
        label: 'Received',
        data: data.dailyVolume.map(d => d.received),
        borderColor: '#db2777',
        backgroundColor: 'rgba(219, 39, 119, 0.12)',
        tension: 0.4,
        fill: true
      },
      {
        label: 'Completed',
        data: data.dailyVolume.map(d => d.completed),
        borderColor: '#0ea5e9',
        backgroundColor: 'rgba(14, 165, 233, 0.12)',
        tension: 0.4,
        fill: true
      }
    ]
  };

  const barChartData = {
    labels: data.yearlyVolume.map(y => y.year.toString()),
    datasets: [{
      label: 'Items by Return Year',
      data: data.yearlyVolume.map(y => y.count),
      backgroundColor: '#db2777',
      borderRadius: 6,
      borderWidth: 0
    }]
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: textColor,
          usePointStyle: true,
          pointStyle: 'circle' as const,
          font: {
            size: 12,
            weight: 'normal' as const
          },
          padding: 20
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: textColor,
          font: {
            size: 11
          }
        },
        grid: {
          color: gridColor,
          borderColor: gridColor
        }
      },
      y: {
        ticks: {
          color: textColor,
          font: {
            size: 11
          }
        },
        grid: {
          color: gridColor,
          borderColor: gridColor
        }
      }
    }
  };

  const pieChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: textColor,
          usePointStyle: true,
          pointStyle: 'circle' as const,
          font: {
            size: 12,
            weight: 'normal' as const
          },
          padding: 20
        }
      }
    }
  };

  const barChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          color: textColor,
          usePointStyle: true,
          pointStyle: 'circle' as const,
          font: {
            size: 12,
            weight: 'normal' as const
          },
          padding: 20
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: textColor,
          font: {
            size: 11
          },
          align: 'center' as const
        },
        grid: {
          color: gridColor,
          borderColor: gridColor
        }
      },
      y: {
        ticks: {
          color: textColor,
          font: {
            size: 11
          }
        },
        grid: {
          color: gridColor,
          borderColor: gridColor
        }
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      {/* Filter Controls */}
      <div className="mb-6">
        <Card>
          <div className="flex items-center gap-4">
            <label htmlFor="year-filter" className="font-medium text-app-text">
              Filter by Return Year:
            </label>
            <Dropdown
              id="year-filter"
              value={selectedYear}
              options={yearOptions}
              onChange={(e) => handleYearChange(e.value)}
              placeholder="Select Year"
              className="w-48"
              disabled={loading}
            />
            {loading && (
              <div className="text-sm text-app-muted">Loading...</div>
            )}
          </div>
        </Card>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-app-accent-soft text-app-accent" aria-hidden="true">
              <i className="pi pi-inbox text-xl" />
            </span>
            <div>
              <div className="text-3xl font-bold leading-none text-app-text">{data.totalItems}</div>
              <div className="mt-1 text-sm text-app-muted">Total Items</div>
            </div>
          </div>
        </Card>
        
        <Card>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-500" aria-hidden="true">
              <i className="pi pi-bolt text-xl" />
            </span>
            <div>
              <div className="text-3xl font-bold leading-none text-app-text">{data.activeItems}</div>
              <div className="mt-1 text-sm text-app-muted">Active Items</div>
            </div>
          </div>
        </Card>
        
        <Card>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-green-500/10 text-green-500" aria-hidden="true">
              <i className="pi pi-check-circle text-xl" />
            </span>
            <div>
              <div className="text-3xl font-bold leading-none text-app-text">{data.completedItems}</div>
              <div className="mt-1 text-sm text-app-muted">Completed Items</div>
            </div>
          </div>
        </Card>
        
        <Card>
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500" aria-hidden="true">
              <i className="pi pi-clock text-xl" />
            </span>
            <div>
              <div className="text-3xl font-bold leading-none text-app-text">{data.averageProcessingTime}</div>
              <div className="mt-1 text-sm text-app-muted">Avg. Processing Days</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Status Distribution */}
        <Card>
          <div className="card-header mb-4">
            <h3 className="text-lg font-semibold text-app-text">Status Distribution</h3>
          </div>
          <div style={{ height: '300px' }}>
            <Chart type="pie" data={pieChartData} options={pieChartOptions} />
          </div>
        </Card>

        {/* Daily Volume Trend */}
        <Card>
          <div className="card-header mb-4">
            <h3 className="text-lg font-semibold text-app-text">Daily Volume (Last 30 Days)</h3>
          </div>
          <div style={{ height: '300px' }}>
            <Chart type="line" data={lineChartData} options={chartOptions} />
          </div>
        </Card>
      </div>

      {/* Second Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Return Year Distribution */}
        <Card>
          <div className="card-header mb-4">
            <h3 className="text-lg font-semibold text-app-text">Volume by Return Year</h3>
          </div>
          <div style={{ height: '300px' }}>
            <Chart type="bar" data={barChartData} options={barChartOptions} />
          </div>
        </Card>

        {/* Queue Metrics */}
        <Card>
          <div className="card-header mb-4">
            <h3 className="text-lg font-semibold text-app-text">Queue Metrics</h3>
          </div>
          <div className="space-y-4">
            <div className="flex justify-between items-center p-4 bg-app-inset rounded-xl border border-app-border">
              <span className="font-medium">Items in Queue</span>
              <Badge value={data.queueMetrics.totalInQueue} severity="info" size="large" />
            </div>
            <div className="flex justify-between items-center p-4 bg-app-inset rounded-xl border border-app-border">
              <span className="font-medium">Oldest Item (Days)</span>
              <Badge value={data.queueMetrics.oldestItem} severity="danger" size="large" />
            </div>
            <div className="flex justify-between items-center p-4 bg-app-inset rounded-xl border border-app-border">
              <span className="font-medium">Received Items (%)</span>
              <Badge value={`${data.queueMetrics.receivedPercentage}%`} severity="success" size="large" />
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <div className="card-header mb-4">
          <h3 className="text-lg font-semibold text-app-text">Recent Activity</h3>
        </div>
        <div className="space-y-3">
          {data.recentActivity.map((activity) => (
            <div key={activity.id} className="flex justify-between items-center p-3 bg-app-inset rounded-xl border border-app-border">
              <div>
                <div className="font-medium text-app-text">{activity.identifier}</div>
                <div className="text-sm text-app-muted">{activity.action}</div>
              </div>
              <div className="text-sm text-app-muted">
                {format(activity.timestamp, 'MMM dd, yyyy HH:mm')} {
                  activity.timestamp.toLocaleString('en-US', { 
                    timeZoneName: 'short' 
                  }).split(' ').pop()
                }
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
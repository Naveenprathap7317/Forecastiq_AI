export interface SampleDataset {
  id: string;
  name: string;
  description: string;
  csvContent: string;
}

export const SAMPLES: SampleDataset[] = [
  {
    id: 'product-sales-daily',
    name: 'Retail Product Sales (Daily)',
    description: 'Daily sales for a consumer retail item over 60 days, showing weekly seasonality (weekend peaks), promotions, and a positive growth trend.',
    csvContent: `Date,Sales,Price,Promo,Category
2026-05-01,152,14.99,false,Electronics
2026-05-02,234,14.99,false,Electronics
2026-05-03,260,14.99,false,Electronics
2026-05-04,130,14.99,false,Electronics
2026-05-05,145,14.99,false,Electronics
2026-05-06,160,14.99,false,Electronics
2026-05-07,185,14.99,false,Electronics
2026-05-08,198,14.99,false,Electronics
2026-05-09,285,12.99,true,Electronics
2026-05-10,310,12.99,true,Electronics
2026-05-11,142,14.99,false,Electronics
2026-05-12,156,14.99,false,Electronics
2026-05-13,172,14.99,false,Electronics
2026-05-14,195,14.99,false,Electronics
2026-05-15,220,14.99,false,Electronics
2026-05-16,305,14.99,false,Electronics
2026-05-17,320,14.99,false,Electronics
2026-05-18,160,14.99,false,Electronics
2026-05-19,174,14.99,false,Electronics
2026-05-20,192,14.99,false,Electronics
2026-05-21,215,14.99,false,Electronics
2026-05-22,238,14.99,false,Electronics
2026-05-23,340,11.99,true,Electronics
2026-05-24,375,11.99,true,Electronics
2026-05-25,182,14.99,false,Electronics
2026-05-26,196,14.99,false,Electronics
2026-05-27,218,14.99,false,Electronics
2026-05-28,245,14.99,false,Electronics
2026-05-29,268,14.99,false,Electronics
2026-05-30,390,14.99,false,Electronics
2026-05-31,412,14.99,false,Electronics
2026-06-01,210,14.99,false,Electronics
2026-06-02,224,14.99,false,Electronics
2026-06-03,248,14.99,false,Electronics
2026-06-04,275,14.99,false,Electronics
2026-06-05,298,14.99,false,Electronics
2026-06-06,440,12.99,true,Electronics
2026-06-07,465,12.99,true,Electronics
2026-06-08,230,14.99,false,Electronics
2026-06-09,246,14.99,false,Electronics
2026-06-10,270,14.99,false,Electronics
2026-06-11,298,14.99,false,Electronics
2026-06-12,322,14.99,false,Electronics
2026-06-13,485,14.99,false,Electronics
2026-06-14,510,14.99,false,Electronics
2026-06-15,255,14.99,false,Electronics
2026-06-16,274,14.99,false,Electronics
2026-06-17,298,14.99,false,Electronics
2026-06-18,328,14.99,false,Electronics
2026-06-19,354,14.99,false,Electronics
2026-06-20,530,11.99,true,Electronics
2026-06-21,555,11.99,true,Electronics
2026-06-22,278,14.99,false,Electronics
2026-06-23,296,14.99,false,Electronics
2026-06-24,322,14.99,false,Electronics
2026-06-25,355,14.99,false,Electronics
2026-06-26,380,14.99,false,Electronics
2026-06-27,575,14.99,false,Electronics
2026-06-28,605,14.99,false,Electronics
2026-06-29,305,14.99,false,Electronics
2026-06-30,324,14.99,false,Electronics`
  },
  {
    id: 'saas-mrr-monthly',
    name: 'SaaS Monthly Recurring Revenue (MRR)',
    description: 'Monthly SaaS startup MRR metrics over 24 months, showing steady compounded exponential growth with no strong weekly seasonality.',
    csvContent: `Month,MRR,ActiveCustomers,ChurnRate
2024-07,12000,120,0.032
2024-08,13500,132,0.029
2024-09,15200,145,0.031
2024-10,16900,158,0.028
2024-11,18800,172,0.030
2024-12,21500,190,0.025
2025-01,22800,201,0.027
2025-02,24600,214,0.026
2025-03,27100,230,0.029
2025-04,29800,248,0.024
2025-05,32400,265,0.025
2025-06,35800,288,0.022
2025-07,38900,309,0.023
2025-08,42100,328,0.024
2025-09,45800,352,0.021
2025-10,49500,374,0.022
2025-11,53800,402,0.019
2025-12,59200,435,0.018
2026-01,62400,454,0.020
2026-02,66200,478,0.019
2026-03,71500,508,0.018
2026-04,76900,539,0.016
2026-05,82500,571,0.017
2026-06,89400,612,0.015`
  },
  {
    id: 'inventory-demand-weekly',
    name: 'Warehouse Stock Demand (Weekly)',
    description: 'Weekly stock demand for grocery supplies over 52 weeks, displaying seasonal peaks in summer and winter and showing stable baseline requirements.',
    csvContent: `WeekStarting,Demand,StockLevel,IsHolidayWeek
2025-07-07,450,1200,false
2025-07-14,480,1150,false
2025-07-21,520,1100,false
2025-07-28,540,1300,false
2025-08-04,490,1200,false
2025-08-11,460,1100,false
2025-08-18,440,1150,false
2025-08-25,410,1200,false
2025-09-01,485,1400,true
2025-09-08,390,1200,false
2025-09-15,380,1100,false
2025-09-22,375,1000,false
2025-09-29,360,1100,false
2025-10-06,380,1200,false
2025-10-13,395,1150,false
2025-10-20,410,1100,false
2025-10-27,450,1300,false
2025-11-03,420,1200,false
2025-11-10,430,1100,false
2025-11-17,460,1150,false
2025-11-24,580,1500,true
2025-12-01,480,1200,false
2025-12-08,510,1300,false
2025-12-15,690,1800,false
2025-12-22,850,2000,true
2025-12-29,420,1100,false
2026-01-05,350,1000,false
2026-01-12,340,1100,false
2026-01-19,345,1050,false
2026-01-26,360,1200,false
2026-02-02,370,1100,false
2026-02-09,380,1150,false
2026-02-16,395,1300,false
2026-02-23,360,1100,false
2026-03-02,380,1200,false
2026-03-09,390,1150,false
2026-03-16,405,1100,false
2026-03-23,415,1200,false
2026-03-30,430,1250,false
2026-04-06,445,1300,false
2026-04-13,430,1200,false
2026-04-20,455,1150,false
2026-04-27,470,1250,false
2026-05-04,490,1300,false
2026-05-11,480,1200,false
2026-05-18,510,1400,true
2026-05-25,495,1300,false
2026-06-01,520,1200,false
2026-06-08,540,1100,false
2026-06-15,565,1300,false
2026-06-22,580,1200,false
2026-06-29,595,1250,false`
  }
];

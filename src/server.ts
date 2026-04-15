import express, { Request, Response } from 'express';
import cors from 'cors';
import { Economy, EconomyConfig } from './simulation/Economy';

const app = express();
app.use(cors());
app.use(express.json());

let economy = new Economy();

app.get('/', (_req: Request, res: Response) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
      <title>Fiat Economy Simulator</title>
      <style>
        body { font-family: sans-serif; max-width: 800px; margin: 40px auto; padding: 0 20px; }
        h1 { color: #2c3e50; }
        h2 { color: #34495e; }
        code { background: #ecf0f1; padding: 2px 6px; border-radius: 3px; }
        pre { background: #ecf0f1; padding: 12px; border-radius: 5px; overflow-x: auto; }
        a { color: #2980b9; }
      </style>
    </head>
    <body>
      <h1>Fiat Economy Simulator</h1>
      <p>A simulation of a fiat economy with a central bank, commercial banks, government, firms, and people.</p>
      <h2>API Endpoints</h2>
      <ul>
        <li><code>GET /api/state</code> – Get current economy state</li>
        <li><code>POST /api/step</code> – Advance simulation by one period</li>
        <li><code>POST /api/reset</code> – Reset simulation to initial state</li>
        <li><code>GET /api/history</code> – Get economic statistics history</li>
      </ul>
      <h2>Quick Start</h2>
      <pre>
# Get state
curl http://localhost:3000/api/state

# Step simulation
curl -X POST http://localhost:3000/api/step

# Get history
curl http://localhost:3000/api/history
      </pre>
    </body>
    </html>
  `);
});

app.get('/api/state', (_req: Request, res: Response) => {
  res.json(economy.getState());
});

app.post('/api/step', (_req: Request, res: Response) => {
  economy.step();
  res.json({ period: economy.getPeriod(), state: economy.getState() });
});

app.post('/api/reset', (req: Request, res: Response) => {
  const config: EconomyConfig = req.body || {};
  economy = new Economy(config);
  res.json({ message: 'Economy reset', state: economy.getState() });
});

app.get('/api/history', (_req: Request, res: Response) => {
  res.json(economy.getHistory());
});

export { app };

# Indian Options Trading Advisor — TradingView Edition (V1)

A recommendation-only swing-trading research prototype for NIFTY and BANKNIFTY options. This edition embeds TradingView's official Advanced Chart widget and does not require a Groww or Zerodha API token.

## What works now

- TradingView Advanced Chart embedded in the dashboard. Choose NIFTY 50 or NIFTY BANK and switch chart timeframes.
- EMA, RSI and MACD are enabled as chart studies where supported by the selected TradingView symbol/widget.
- Existing market cards and advisor signals run on synthetic demo candles only. They are labelled as demo and are not live quotes or trade recommendations.
- Paper risk calculator uses ₹50,000 capital and a 2% / ₹1,000 planned-risk ceiling.
- No broker connection, order placement, or automatic execution.

## Critical TradingView data limitation

TradingView's public widgets are for displaying TradingView-provided market data. TradingView states that widget data may be delayed, that widgets do not provide an API for exporting/downloading market data or indicator values, and that upgraded TradingView profile plans do not make embedded widget data real-time. See: https://www.tradingview.com/widget-docs/faq/data/

TradingView's terms also restrict using its market data for non-display purposes such as algorithmic decision-making, risk-management programs, or automated processing, and prohibit scraping/automated extraction. See: https://www.tradingview.com/policies/

Therefore, this application intentionally does **not** read, scrape, export, or calculate signals from the embedded TradingView chart. The chart is a human-viewing panel only. The advisor's sample signals remain synthetic. To generate real market recommendations, connect a separately licensed data source that permits programmatic analysis (for example, an eligible broker/data-provider API), or use a source whose terms explicitly permit that use. Do not treat chart visuals or synthetic demo signals as a basis for live trades.

## Run locally

Requirements: Node.js 18+ and npm.

1. Extract the project ZIP.
2. Run `npm install`.
3. Run `npm start`.
4. Open http://localhost:3000.

No `.env` credentials are needed for this TradingView chart edition. An internet connection is required for the embedded widget.

## Risk configuration

Paper capital: INR 50,000. Planned risk ceiling: 2% = INR 1,000. This is a ceiling, not a target. The calculator estimates one-lot premium risk plus entered costs; actual option risk can be materially affected by gaps, liquidity, slippage, volatility and theta.

## Architecture

- `frontend/`: dashboard, TradingView embed, paper risk calculator.
- `backend/routes/`: local API endpoints.
- `backend/services/indicators.js`: indicator calculations for the synthetic demo engine.
- `backend/services/advisor.js`: transparent sample scoring logic.
- `backend/services/risk.js`: position-risk calculation.
- `backend/services/demo.js`: synthetic sample data.

## Important

This is an educational software prototype, not investment advice. It does not establish profitability. Paper-test any independently sourced strategy with realistic costs before considering real capital.

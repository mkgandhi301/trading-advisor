# Indian Options Trading Advisor — Upstox data / Groww broker

Personal-use research dashboard for NIFTY and BANKNIFTY options. Upstox supplies market data; Groww remains the intended broker for manual execution. The app does not place orders.

## Data source and permissions

Upstox standard APIs currently provide market-data endpoints without a separate paid Plus plan. An Upstox account and an OAuth access token are required. Access tokens are generated through the Upstox OAuth flow and are short-lived/daily. See https://upstox.com/trading-api/ and https://upstox.com/developer/api-documentation/authentication/.

**Important usage restriction:** Upstox permits use of its market data for your own private analysis and paper trading. It does not permit redistributing or displaying that data to other users. Keep this deployment private and protected with the required HTTP Basic Auth credentials. Do not share the URL or credentials.

## Render setup

In Render → trading-advisor-v1 → Environment, set:
- `UPSTOX_ACCESS_TOKEN`: daily Upstox OAuth access token.
- `ADVISOR_USERNAME`: private dashboard username.
- `ADVISOR_PASSWORD`: long unique password.

Remove old `GROWW_ACCESS_TOKEN`; it is no longer used for market data. Save and redeploy. The browser will request the dashboard username/password using HTTP Basic Authentication.

## Upstox app setup

1. Create/sign in to an Upstox account.
2. Open https://account.upstox.com/developer/apps and create an API app.
3. Set a redirect URL that you control and complete the Upstox OAuth authorization-code flow.
4. Exchange the one-time authorization code for an access token on a secure backend; never expose the client secret in frontend code or GitHub.
5. Put the access token in Render as `UPSTOX_ACCESS_TOKEN`. Refresh it using Upstox's documented daily authentication process.

Official docs:
- Auth: https://upstox.com/developer/api-documentation/authentication/
- Rate limits: https://upstox.com/developer/api-documentation/rate-limiting/
- Historical candles V3: https://upstox.com/developer/api-documentation/v3/get-historical-candle-data/
- Option contracts: https://upstox.com/developer/api-documentation/get-option-contracts/
- Option chain: https://upstox.com/developer/api-documentation/get-pc-option-chain/
- Usage policy: https://upstox.com/developer/api-documentation/api-usage-policy/

## Signal engine

- Intraday uses 15-minute index candles; swing uses daily candles.
- Indicators: EMA20/50, RSI14, MACD, ATR14, volume and 20-candle breakout/breakdown.
- Combined mode requires intraday and swing directions to agree.
- Option selection uses nearest expiry, delta band, volume, open interest, bid/ask availability and strike proximity.
- WAIT is returned for insufficient/stale candles, closed markets, unconfirmed direction or no qualifying option.
- ₹50,000 paper capital; risk ceiling 2% = ₹1,000.
- No synthetic sample data is used in live BUY/SELL signals. Legacy demo signal endpoint is disabled.

Signals are research outputs, not guarantees or personalised financial advice. Confirm spread, lot size, liquidity, costs and slippage. Do not place a trade solely because a signal appears.

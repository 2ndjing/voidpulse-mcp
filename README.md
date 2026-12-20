# voidpulse-mcp

**Zero-dependency MCP server for Astronomical True Solar Time, 24 Solar Terms Chronobiology Pacing, and Song-Dynasty Binary 64-Hexagram Situational Decision Matrices.**

零外部依赖的 Model Context Protocol (MCP) 服务器：提供**天文真太阳时校准**、**2027 二十四节气节律建议**与**宋代邵雍二进制六十四卦决策矩阵**。

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org/)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-success.svg)](#)

---

## Why `voidpulse-mcp`? / 为什么选择它？

- **Zero npm dependencies (零外部依赖)**: Pure Node.js (`>=18`) standard library. Instant startup with `npx -y voidpulse-mcp` or `node index.js`—zero install bloat, zero supply-chain friction.
- **Dual Stdio Transport**: Speaks standard MCP newline-delimited JSON-RPC 2.0 (`2024-11-05`) and auto-detects `Content-Length` framed stdio if sent by a client.
- **Rational Chronobiology & Systems Framing (去玄学化、重科学节律与系统推演)**: Grounds solar time in NOAA astronomical harmonics, seasonal pacing in circadian/capacity engineering (e.g., **Xiaoman 80% capacity rule**), and 64-hexagram situational analysis in **Shao Yong’s (1011–1077) binary vector algebra**—the exact 6-bit *Xiantian* sequence sent to **G.W. Leibniz in 1701**.

---

## Quick Start / 快速配置

### Claude Desktop / Cursor / Windsurf (`mcpServers`)

Run directly from GitHub via `npx` (works immediately without separate npm install):

```json
{
  "mcpServers": {
    "voidpulse": {
      "command": "npx",
      "args": ["-y", "github:voidpulse-art/voidpulse-mcp"]
    }
  }
}
```

Or once installed via npm / Smithery / Glama:

```json
{
  "mcpServers": {
    "voidpulse": {
      "command": "npx",
      "args": ["-y", "voidpulse-mcp"]
    }
  }
}
```

### Local Run / 本地运行与测试

```bash
node index.js
npm test
```

---

## Available Tools / 工具清单

### 1. `calibrate_true_solar_time`
Computes the astronomical **Equation of Time** (NOAA harmonic series, `< 0.5 min` accuracy) + longitudinal meridian offset `(longitude - utcOffset * 15) * 4` minutes to derive exact **Local True Solar Time**, active & upcoming **2027 Eastern 24 Solar Terms** (`15°` solar longitude), and seasonal pacing guidance.

计算均时差（Equation of Time）与经度时差，输出精确真太阳时、2027 二十四节气坐标（每 15° 黄经）与对应能量节律建议（如小满 80% 容量留白法则）。

### 2. `preview_annual_rhythm`
Deterministically calculates your **Sexagenary (Ganzhi) Day Pillar** and **5-Element Chrono-Pacing Archetype** (Wood / Fire / Earth / Metal / Water) with execution strengths, burnout blindspots, and seasonal macro advice. Includes direct links to:
- Full 12-month Green/Yellow/Red schedule & 60-day RFC-5545 `.ics` export: [cycle.voidpulse.art](https://cycle.voidpulse.art/?utm_source=voidpulse_mcp)
- Free 2027 24-Solar-Terms `.ics` calendar: [voidpulse-2027-solar-terms-en.ics](https://cycle.voidpulse.art/downloads/voidpulse-2027-solar-terms-en.ics)

推演个人干支日柱与五行时间节律构型（执行优势、过载盲区、四季宏节奏），并附带完整红绿灯日历与 2027 二十四节气 `.ics` 订阅链接。

### 3. `cast_situational_matrix`
Implements **Song Dynasty Shao Yong’s binary 64-hexagram derivation** (`0=Yin`, `1=Yang`) to map any decision question into:
- **Primary State (本卦 · Current Reality)**
- **Nuclear Undercurrent (互卦 · Hidden Structural Friction)**
- **Shifting Trajectory (变卦 · Evolving Outcome)**

Each state returns systems-thinking reflection prompts plus a link to **VOIDPULSE · 观澜** ([matrix.voidpulse.art](https://matrix.voidpulse.art/?utm_source=voidpulse_mcp)) for a full 6-Layer Strategic Report & 7-day MVP action plan.

基于宋代邵雍先天二进制编码（1701 年启发莱布尼茨二进制算术），输出本卦（现状）、互卦（隐性结构摩擦）、变卦（演化趋势）及系统动力学思考提示。

---

## License

MIT © [VOIDPULSE (voidpulse.art)](https://cycle.voidpulse.art/?utm_source=voidpulse_mcp)

'use strict';

const assert = require('node:assert');
const { spawn } = require('node:child_process');
const path = require('node:path');

const SERVER_PATH = path.join(__dirname, 'index.js');

function runNdjsonTests() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER_PATH], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdoutBuf = '';
    let stderrBuf = '';
    const responses = new Map();

    const expectedIds = [1, 2, 3, 4, 5, 6];

    child.stderr.on('data', (chunk) => {
      stderrBuf += chunk.toString('utf8');
    });

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString('utf8');
      let idx;
      while ((idx = stdoutBuf.indexOf('\n')) !== -1) {
        const line = stdoutBuf.slice(0, idx).trim();
        stdoutBuf = stdoutBuf.slice(idx + 1);
        if (!line) continue;
        const msg = JSON.parse(line);
        responses.set(msg.id, msg);
      }
      if (expectedIds.every((id) => responses.has(id))) {
        child.stdin.end();
      }
    });

    child.on('error', reject);
    child.on('close', (code) => {
      try {
        assert.strictEqual(code, 0, `Expected exit code 0, got ${code}. stderr: ${stderrBuf}`);
        assert.strictEqual(stderrBuf, '', `Unexpected stderr output: ${stderrBuf}`);

        // 1. initialize
        const initRes = responses.get(1);
        assert.strictEqual(initRes.jsonrpc, '2.0');
        assert.strictEqual(initRes.result.protocolVersion, '2024-11-05');
        assert.strictEqual(initRes.result.serverInfo.name, 'voidpulse-mcp');

        // 2. ping
        const pingRes = responses.get(2);
        assert.strictEqual(pingRes.jsonrpc, '2.0');
        assert.deepStrictEqual(pingRes.result, {});

        // 3. tools/list
        const listRes = responses.get(3);
        assert.strictEqual(listRes.jsonrpc, '2.0');
        const names = listRes.result.tools.map((t) => t.name);
        assert.deepStrictEqual(names, [
          'calibrate_true_solar_time',
          'preview_annual_rhythm',
          'cast_situational_matrix',
        ]);

        // 4. calibrate_true_solar_time (Xiaoman 2027 check in Chengdu 104.07E)
        const tstRes = responses.get(4);
        assert.strictEqual(tstRes.jsonrpc, '2.0');
        assert.ok(!tstRes.result.isError);
        const tstData = JSON.parse(tstRes.result.content[0].text);
        assert.ok(tstData.trueSolarTime.startsWith('2027-05-22 '));
        assert.strictEqual(tstData.solarTermAlignment2027.current.zh, '小满');
        assert.ok(tstData.solarTermAlignment2027.pacingGuidance.includes('80%'));

        // 5. preview_annual_rhythm
        const rhythmRes = responses.get(5);
        assert.strictEqual(rhythmRes.jsonrpc, '2.0');
        assert.ok(!rhythmRes.result.isError);
        const rhythmData = JSON.parse(rhythmRes.result.content[0].text);
        assert.ok(['Wood', 'Fire', 'Earth', 'Metal', 'Water'].includes(rhythmData.chronoProfile.element));
        assert.ok(rhythmData.nextSteps.fullScheduleUrl.includes('https://cycle.voidpulse.art/?utm_source=voidpulse_mcp'));
        assert.ok(rhythmData.nextSteps.free2027SolarTermsIcsUrl.includes('voidpulse-2027-solar-terms-en.ics'));

        // 6. cast_situational_matrix
        const matrixRes = responses.get(6);
        assert.strictEqual(matrixRes.jsonrpc, '2.0');
        assert.ok(!matrixRes.result.isError);
        const matrixData = JSON.parse(matrixRes.result.content[0].text);
        assert.ok(matrixData.methodNote.includes('Leibniz'));
        assert.ok(matrixData.matrix.primaryState.kingWenNumber >= 1 && matrixData.matrix.primaryState.kingWenNumber <= 64);
        assert.ok(matrixData.matrix.nuclearUndercurrent.kingWenNumber >= 1 && matrixData.matrix.nuclearUndercurrent.kingWenNumber <= 64);
        assert.ok(matrixData.matrix.shiftingTrajectory.kingWenNumber >= 1 && matrixData.matrix.shiftingTrajectory.kingWenNumber <= 64);
        assert.ok(matrixData.cta.matrixUrl.includes('https://matrix.voidpulse.art/?utm_source=voidpulse_mcp'));

        resolve();
      } catch (err) {
        reject(err);
      }
    });

    const requests = [
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2024-11-05',
          capabilities: {},
          clientInfo: { name: 'voidpulse-test-runner', version: '1.0.0' },
        },
      },
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { jsonrpc: '2.0', id: 2, method: 'ping' },
      { jsonrpc: '2.0', id: 3, method: 'tools/list' },
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: {
          name: 'calibrate_true_solar_time',
          arguments: {
            date: '2027-05-22',
            time: '12:00',
            longitude: 104.0668,
            utcOffset: 8,
            city: 'Chengdu',
          },
        },
      },
      {
        jsonrpc: '2.0',
        id: 5,
        method: 'tools/call',
        params: {
          name: 'preview_annual_rhythm',
          arguments: {
            birthDate: '1994-05-21',
            birthTime: '09:30',
            longitude: 121.4737,
            utcOffset: 8,
          },
        },
      },
      {
        jsonrpc: '2.0',
        id: 6,
        method: 'tools/call',
        params: {
          name: 'cast_situational_matrix',
          arguments: {
            question: 'Should we ship our open-source MCP server this week or delay for more features?',
            contextCue: 'Zero dependencies, core tests ready',
            timestamp: '2027-05-22T04:00:00Z',
          },
        },
      },
    ];

    for (const req of requests) {
      child.stdin.write(`${JSON.stringify(req)}\n`);
    }
  });
}

function runFramedTest() {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [SERVER_PATH], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let buf = Buffer.alloc(0);
    child.stdout.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      const str = buf.toString('utf8');
      const sep = str.indexOf('\r\n\r\n');
      if (sep !== -1) {
        const header = str.slice(0, sep);
        const m = header.match(/Content-Length:\s*(\d+)/i);
        if (m) {
          const len = Number(m[1]);
          const body = buf.subarray(sep + 4, sep + 4 + len).toString('utf8');
          if (Buffer.byteLength(body, 'utf8') === len) {
            const parsed = JSON.parse(body);
            assert.strictEqual(parsed.id, 99);
            assert.strictEqual(parsed.result.protocolVersion, '2024-11-05');
            child.stdin.end();
          }
        }
      }
    });

    child.on('error', reject);
    child.on('close', (code) => {
      assert.strictEqual(code, 0, `Framed mode exited with ${code}`);
      resolve();
    });

    const payload = JSON.stringify({
      jsonrpc: '2.0',
      id: 99,
      method: 'initialize',
      params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'framed-test', version: '1.0.0' } },
    });
    child.stdin.write(`Content-Length: ${Buffer.byteLength(payload, 'utf8')}\r\n\r\n${payload}`);
  });
}

(async () => {
  await runNdjsonTests();
  await runFramedTest();
  console.log('ALL TESTS PASSED: initialize, ping, tools/list, 3 MCP tools (NDJSON + Content-Length framed stdio).');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});

// @regression-guard: driverReports extracts report payloads from sendMessage calls
import { driverReports, type ReportMessage } from './boundedFillE2e';

describe('driverReports', () => {
  it('maps sendMessage calls to their report payloads', () => {
    const sendMessage = jest.fn<Promise<void>, [ReportMessage]>();
    sendMessage.mock.calls.push(
      [{ type: 'report', runId: 1, report: { done: true } }],
      [{ type: 'report', runId: 2, report: { done: false, pageCount: 3 } }],
    );
    expect(driverReports(sendMessage)).toEqual([
      { done: true },
      { done: false, pageCount: 3 },
    ]);
  });
});

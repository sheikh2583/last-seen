import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

/**
 * Runs each job in a worker and returns the answers in the order of the jobs. Every job carries its own seeds,
 * so the answers do not depend on how many workers there are.
 * @param {URL} script
 * @param {any[]} jobs
 * @returns {Promise<any[]>}
 */
export async function runAll(script, jobs) {
  /** @type {any[]} */
  const answers = new Array(jobs.length);
  let next = 0;
  const lanes = Math.min(jobs.length, Math.max(1, Math.floor(availableParallelism() / 2)));
  await Promise.all(Array.from({ length: lanes }, async () => {
    while (next < jobs.length) {
      const index = next++;
      answers[index] = await new Promise((resolve, reject) => {
        const worker = new Worker(script, { workerData: jobs[index] });
        worker.once('message', resolve);
        worker.once('error', reject);
      });
    }
  }));
  return answers;
}

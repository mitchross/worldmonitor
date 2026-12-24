import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import YAML from 'yaml';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// Docker drops a build arg that the Dockerfile does not declare, without failing the build.
describe('fork self-hosted app image', () => {
  it('declares every build arg the publish workflow passes, before the Vite build', () => {
    const { jobs } = YAML.parse(read('.github/workflows/docker-publish-selfhosted.yml'));
    const build = jobs.app.steps.find((step) => step.uses?.startsWith('docker/build-push-action@'));
    const args = build.with['build-args'].trim().split('\n').map((line) => line.split('=')[0].trim());
    assert.ok(args.includes('VITE_SELF_HOSTED'));

    const dockerfile = read(build.with.file);
    const viteBuild = dockerfile.search(/^RUN .*\bvite build\b/m);
    assert.notEqual(viteBuild, -1, 'Vite build step not found');
    const builder = dockerfile.slice(0, viteBuild);
    for (const arg of args) {
      assert.match(builder, new RegExp(`^ARG ${arg}(=|$)`, 'm'), `${arg} is passed but never reaches the Vite build`);
    }
  });
});

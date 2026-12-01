// @vitest-environment node
// The extension and Bigfoot's API in step (BIG-306): what the extension sends and reads, checked against
// the API's own schema (api/openapi.json) and access token format (api/app/auth.py), so an API change
// that would break the extension fails in the same PR. CI's `extension` job runs when either file
// changes (scripts/code-changed.mjs).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD_LENGTH, jobDetails, newApplication } from "./application.js";
import { POSTING_URL_LENGTH } from "./posting-url.js";
import { DEFAULTS, LOCAL_API_HOSTS, TOKEN_PATTERN, originPattern } from "./settings.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const openapi = JSON.parse(read("../../api/openapi.json"));
const manifest = JSON.parse(read("../manifest.json"));
const schemas = openapi.components.schemas;

/** A field's schema, through a nullable field's anyOf. */
const field = (schema, name) => {
  const property = schemas[schema].properties[name];
  return property.anyOf?.find((option) => option.type !== "null") ?? property;
};

/** Each field the extension sends must be one the API takes, with a value it allows. */
function expectAccepted(schema, body) {
  for (const [name, value] of Object.entries(body)) {
    expect(Object.keys(schemas[schema].properties), `${schema}.${name}`).toContain(name);
    const { enum: allowed } = field(schema, name);
    if (allowed) expect(allowed, `${schema}.${name}`).toContain(value);
  }
}

const answer = { company: "Acme", title: "Engineer", postingUrl: "https://acme.example/jobs/1", on: "2026-11-30" };

describe("the API takes what the extension sends", () => {
  it("calls the routes the API has", () => {
    expect(Object.keys(openapi.paths["/applications"])).toEqual(expect.arrayContaining(["get", "post"]));
    expect(Object.keys(openapi.paths["/applications/{application_id}"])).toContain("patch");
    expect(Object.keys(openapi.paths["/postings"])).toEqual(expect.arrayContaining(["get", "post"]));
    expect(Object.keys(openapi.paths["/postings/{posting_id}"])).toContain("patch");
    expect(Object.keys(openapi.paths["/postings/{posting_id}/apply"])).toContain("post");
  });

  it("adds an application, applied today, or saves a posting", () => {
    expectAccepted("ApplicationCreate", newApplication(answer));
    expectAccepted("PostingCreate", jobDetails(answer));
  });

  it("updates an application, or a posting it then marks applied", () => {
    expectAccepted("ApplicationPatch", jobDetails(answer));
    expectAccepted("PostingPatch", jobDetails(answer));
    expectAccepted("MarkApplied", { applied_on: answer.on });
  });

  it("clips company, title, and posting link to the API’s limits", () => {
    for (const schema of ["ApplicationCreate", "PostingCreate"]) {
      for (const name of ["company", "title"]) expect(field(schema, name).maxLength, `${schema}.${name}`).toBe(FIELD_LENGTH);
      expect(field(schema, "posting_url").maxLength, `${schema}.posting_url`).toBe(POSTING_URL_LENGTH);
    }
  });

  it("reads fields every application and posting has", () => {
    expect(schemas.Application.required).toEqual(expect.arrayContaining(["id", "company", "title", "posting_url", "status", "applied_on"]));
    expect(schemas.Posting.required).toEqual(expect.arrayContaining(["id", "company", "title", "posting_url"]));
  });
});

describe("access tokens and addresses", () => {
  it("checks a token against the pattern the API issues", () => {
    const auth = read("../../api/app/auth.py");
    const prefix = auth.match(/^ACCESS_TOKEN_PREFIX = "(.+)"$/m)[1];
    const pattern = auth
      .match(/^ACCESS_TOKEN_PATTERN = re\.compile\(rf"(.+)"\)$/m)[1]
      .replace("{ACCESS_TOKEN_PREFIX}", prefix)
      .replaceAll("{{", "{")
      .replaceAll("}}", "}");
    expect(TOKEN_PATTERN.source).toBe(pattern);
  });

  it("has the host permission for the default API", () => {
    expect(manifest.host_permissions).toContain(originPattern(DEFAULTS.apiUrl));
  });

  it("can ask for a local API, and no other", () => {
    expect(manifest.optional_host_permissions).toEqual(LOCAL_API_HOSTS.map((host) => originPattern(`http://${host}`)));
  });
});

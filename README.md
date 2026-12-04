# Hive Boots

English | [Tiếng Việt](README.vi.md)

Hive Boots is a framework for **Data Spec-Driven Development (DSDD)**. It
helps a project make its required context explicit as structured data, then
work with AI and people to resolve, validate, and maintain that data throughout
the project lifecycle.

## The DSDD idea

Instead of relying on free-form documents as the only source of project
context, a project defines the properties it needs and the rules for those
properties in structured specifications. JSON and YAML hold the authoritative
project data; Markdown can be generated as a readable view when needed.

Each project chooses its own phases and defines the fields, schemas, sources,
policies, outputs, and acceptance criteria relevant to each phase. There is no
single mandatory phase list or universal set of properties.

## People and AI resolve project context together

AI helps people resolve the properties needed by the current phase. It can
consult permitted evidence, ask focused questions, propose values, and
validate them against the project's schema and policies. People clarify
missing information, resolve conflicts, and approve changes.

If evidence is missing or conflicting, the field remains unresolved and
requires human input; AI must not invent a value. A proposed change is not
authoritative until it has passed validation and received the required human
approval.

## How Hive Boots supports the workflow

1. **Define** project-owned schemas, fields, phase workflow, and policies.
2. **Resolve** the current phase's properties using permitted evidence and
   focused human clarification.
3. **Validate** the proposed data and its dependencies against the configured
   rules.
4. **Review and apply** an approved change to the authoritative JSON or YAML
   data.
5. **Generate** Markdown views from validated data when requested.

The `.hive/` directory provides declarative contracts, schemas, workflows,
agent skills, and adapters. Each project owns its working configuration under
`.hive-config/` and can tailor it to its phases. Hive Boots also includes a
local Node.js runtime and an installer for setting up framework files.

## Quick start

The installer requires Node.js 20+, npm, network access, and access to the
GitHub repository. From the root of the project where Hive should be installed,
run:

```sh
npx github:cuongnm0808/hiveboot init
```

Then follow the selected agent's adapter guide and define the project-owned
configuration and phases you need. Installation sets up framework files; it
does not create a complete project configuration, grant agent permissions, or
guarantee that an agent discovers or follows its instructions.

## Development and tests

Install dependencies and run the test suites from this repository:

```sh
npm install
npm test
npm run test:installer
```

`npm test` runs the TypeScript typecheck and TypeScript tests.
`npm run test:installer` runs the installer tests.

## Documentation

- [Framework setup and workflow guide](.hive/README.md)
- [Hướng dẫn framework bằng tiếng Việt](.hive/readme.vi.md)
- [Getting-started skill](.hive/skills/getting-started/SKILL.md)

## Scope and limitations

Hive's declarative contracts and local tests describe expected workflows; they
do not prove that a particular AI platform executes them, has access to a
source, or can safely perform every filesystem operation. Source or strategy
registration does not grant access. Follow the configured human-approval and
platform-permission requirements, and never put credentials or secrets in
project data, evidence, prompts, or generated files.

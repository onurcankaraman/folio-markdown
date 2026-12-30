// Separate files, identities and transactions for the directory and each memory.
export const catalog = `
CREATE TABLE workspaces(
 id TEXT PRIMARY KEY, label TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('pending','ready')),
 location TEXT NOT NULL CHECK(location IN ('managed','portable'))
) STRICT;`;

export const foundation = `
CREATE TABLE workspace(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1), id TEXT NOT NULL UNIQUE,
 generation INTEGER NOT NULL CHECK(generation>=0)
) STRICT;
CREATE TABLE roots(id TEXT PRIMARY KEY, binding TEXT NOT NULL UNIQUE,
 permission TEXT NOT NULL CHECK(permission IN ('allowed','disabled'))) STRICT;
CREATE TABLE sources(id TEXT PRIMARY KEY,kind TEXT NOT NULL,root TEXT NOT NULL REFERENCES roots,
 path TEXT NOT NULL, UNIQUE(root,path), UNIQUE(id,kind)) STRICT;
CREATE TABLE versions(source TEXT NOT NULL REFERENCES sources, tag TEXT NOT NULL CHECK(tag IN ('version','sha256')),
 value TEXT NOT NULL, PRIMARY KEY(source,tag,value)) STRICT;
CREATE TABLE locators(kind TEXT NOT NULL,ref TEXT NOT NULL,source TEXT NOT NULL,
 PRIMARY KEY(kind,ref), UNIQUE(kind,ref,source), FOREIGN KEY(source,kind) REFERENCES sources(id,kind)) STRICT;
CREATE TABLE entities(ref TEXT PRIMARY KEY) STRICT;
CREATE TABLE types(id TEXT PRIMARY KEY,name TEXT NOT NULL,direction TEXT NOT NULL CHECK(direction IN ('directed','symmetric')),
 builtin INTEGER NOT NULL CHECK(builtin IN (0,1))) STRICT;
CREATE TABLE records(kind TEXT NOT NULL CHECK(kind IN ('knowledge','relation')),id TEXT NOT NULL,
 head TEXT NOT NULL, PRIMARY KEY(kind,id),
 FOREIGN KEY(kind,id,head) REFERENCES revisions(kind,id,rev) DEFERRABLE INITIALLY DEFERRED) STRICT;
CREATE TABLE revisions(
 kind TEXT NOT NULL,id TEXT NOT NULL,rev TEXT NOT NULL,previous TEXT,observed TEXT,effective TEXT,
 predicate TEXT REFERENCES types, subject TEXT REFERENCES entities, body TEXT NOT NULL CHECK(json_valid(body)),
 PRIMARY KEY(kind,id,rev),FOREIGN KEY(kind,id) REFERENCES records,
 FOREIGN KEY(kind,id,previous) REFERENCES revisions(kind,id,rev),
 CHECK(previous IS NULL OR previous<>rev),
 CHECK((kind='knowledge')=(predicate IS NULL))) STRICT;
CREATE UNIQUE INDEX one_root ON revisions(kind,id) WHERE previous IS NULL;
CREATE UNIQUE INDEX successor ON revisions(kind,id,previous) WHERE previous IS NOT NULL;
CREATE TABLE endpoints(
 kind TEXT NOT NULL CHECK(kind='relation'),id TEXT NOT NULL,rev TEXT NOT NULL,
 side TEXT NOT NULL CHECK(side IN ('source','target')), target_kind TEXT NOT NULL CHECK(target_kind IN ('knowledge','entity')),
 ref TEXT NOT NULL,bound TEXT,entity TEXT REFERENCES entities,
 knowledge TEXT, PRIMARY KEY(kind,id,rev,side),
 FOREIGN KEY(kind,id,rev) REFERENCES revisions,
 CHECK((target_kind='entity' AND entity IS ref AND knowledge IS NULL AND bound IS NULL)
 OR (target_kind='knowledge' AND knowledge IS ref AND entity IS NULL)),
 FOREIGN KEY(target_kind,knowledge) REFERENCES records,
 FOREIGN KEY(target_kind,knowledge,bound) REFERENCES revisions) STRICT;
CREATE TABLE evidence(
 kind TEXT NOT NULL,id TEXT NOT NULL,rev TEXT NOT NULL,ordinal INTEGER NOT NULL CHECK(ordinal>=0),
 role TEXT NOT NULL CHECK(role IN ('supports','questions')),format TEXT NOT NULL,ref TEXT NOT NULL,
 source TEXT NOT NULL,tag TEXT NOT NULL,value TEXT NOT NULL,
 PRIMARY KEY(kind,id,rev,ordinal),FOREIGN KEY(kind,id,rev) REFERENCES revisions,
 FOREIGN KEY(format,ref,source) REFERENCES locators(kind,ref,source),
 FOREIGN KEY(source,tag,value) REFERENCES versions) STRICT;

-- No lifecycle writer in P004.1. A shared PK enforces event/observation identity.
CREATE TABLE signals(
 id TEXT PRIMARY KEY,family TEXT NOT NULL CHECK(family IN ('event','observation')),
 kind TEXT,record TEXT,rev TEXT,source TEXT,tag TEXT,value TEXT,
 body TEXT NOT NULL CHECK(json_valid(body)),schema_version INTEGER NOT NULL DEFAULT 1 CHECK(schema_version=1),
 CHECK((family='event' AND kind IS NOT NULL AND record IS NOT NULL AND rev IS NOT NULL AND source IS NULL AND tag IS NULL AND value IS NULL)
 OR (family='observation' AND kind IS NULL AND record IS NULL AND rev IS NULL AND source IS NOT NULL AND tag IS NOT NULL AND value IS NOT NULL)),
 FOREIGN KEY(kind,record,rev) REFERENCES revisions,
 FOREIGN KEY(source,tag,value) REFERENCES versions) STRICT;
CREATE UNIQUE INDEX signal_target ON signals(id,kind,record,rev);
CREATE TABLE controls(
 family TEXT NOT NULL CHECK(family IN ('check','tombstone')),kind TEXT NOT NULL,record TEXT NOT NULL,rev TEXT NOT NULL,
 body TEXT NOT NULL CHECK(json_valid(body)),schema_version INTEGER NOT NULL DEFAULT 1 CHECK(schema_version=1),
 FOREIGN KEY(kind,record,rev) REFERENCES revisions) STRICT;
CREATE TABLE forget_requests(
 format TEXT NOT NULL,ref TEXT NOT NULL,body TEXT NOT NULL CHECK(json_valid(body)),
 schema_version INTEGER NOT NULL DEFAULT 1 CHECK(schema_version=1),
 FOREIGN KEY(format,ref) REFERENCES locators) STRICT;
`;

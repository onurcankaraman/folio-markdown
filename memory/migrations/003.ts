// v1 policy metadata is deliberately outside the P003 payload.
export const integrityDDL = `
CREATE INDEX bound_target ON endpoints(target_kind,knowledge,bound);
CREATE TABLE former_paths(source TEXT NOT NULL REFERENCES sources,digest TEXT NOT NULL,PRIMARY KEY(source,digest)) STRICT;
CREATE TABLE attestations(
 family TEXT NOT NULL CHECK(family IN ('event','observation','check','tombstone')),
 digest TEXT NOT NULL, recorded TEXT NOT NULL, issuer TEXT, subject TEXT, PRIMARY KEY(family,digest)
) STRICT;
CREATE TABLE requests(
 token TEXT PRIMARY KEY, generation INTEGER NOT NULL,
 state TEXT NOT NULL CHECK(state IN ('pending','removed')), version INTEGER NOT NULL CHECK(version=1)
) STRICT;
CREATE TABLE suppression(
 token TEXT NOT NULL REFERENCES requests, domain TEXT NOT NULL, digest TEXT NOT NULL,
 PRIMARY KEY(token,domain,digest)
) STRICT;
CREATE INDEX suppressed ON suppression(domain,digest);
CREATE TABLE seals(singleton INTEGER PRIMARY KEY CHECK(singleton=1), privacy TEXT NOT NULL,
 registry TEXT NOT NULL, history TEXT NOT NULL, revisions INTEGER NOT NULL) STRICT;
`;

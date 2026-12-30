export const indexes = `
CREATE INDEX neighbor ON endpoints(target_kind,ref,side,id,rev);
CREATE INDEX evidence_version ON evidence(source,tag,value);
CREATE INDEX locator_source ON locators(source);
CREATE INDEX signal_record ON signals(kind,record,rev);
CREATE INDEX control_record ON controls(kind,record,rev);
CREATE UNIQUE INDEX endpoint_binding ON endpoints(kind,id,rev,side,bound);
CREATE TABLE acceptance_bindings(
 signal TEXT NOT NULL REFERENCES signals,kind TEXT NOT NULL CHECK(kind='relation'),
 record TEXT NOT NULL,rev TEXT NOT NULL,side TEXT NOT NULL,bound TEXT NOT NULL,
 PRIMARY KEY(signal,side),
 FOREIGN KEY(signal,kind,record,rev) REFERENCES signals(id,kind,record,rev),
 FOREIGN KEY(kind,record,rev,side,bound) REFERENCES endpoints(kind,id,rev,side,bound)) STRICT;
`;

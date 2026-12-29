import { useEffect, useMemo, useState } from 'react';
import type { PublisherPackageResult, PublisherTemplate, PublisherValidation } from '../../shared/contract';
import { Icon } from '../icons';
import { useRift } from '../riftContext';
import { Badge, Button, Card, EmptyState, PageHeader } from '../components/ui';
import { cx } from '../util';

type IssueTone = 'error' | 'warning' | 'info';

function manifestDefaults(files: Record<string, string>): { name: string; version: string; description: string } {
  try {
    const parsed = JSON.parse(files['manifest.json'] ?? '{}') as Record<string, unknown>;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      version: typeof parsed.version === 'string' ? parsed.version : '1.0.0',
      description: typeof parsed.description === 'string' ? parsed.description : ''
    };
  } catch {
    return { name: '', version: '1.0.0', description: '' };
  }
}

export function PublisherPage() {
  const { openRoute, toast } = useRift();
  const [templates, setTemplates] = useState<PublisherTemplate[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [projectName, setProjectName] = useState('');
  const [projectPath, setProjectPath] = useState('');
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState('');
  const [validation, setValidation] = useState<PublisherValidation | null>(null);
  const [pkg, setPkg] = useState<PublisherPackageResult | null>(null);
  const [makeCrx, setMakeCrx] = useState(true);
  const [busy, setBusy] = useState('');
  const [dirty, setDirty] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [addingFile, setAddingFile] = useState(false);

  useEffect(() => {
    void window.rift.publisher
      .listTemplates()
      .then((list) => {
        setTemplates(list);
        if (list.length > 0) setSelectedTemplate((current) => current || list[0].id);
      })
      .catch(() => toast('Could not load the starter templates.'));
  }, [toast]);

  const defaults = useMemo(() => manifestDefaults(files), [files]);
  const [metaName, setMetaName] = useState('');
  const [metaVersion, setMetaVersion] = useState('1.0.0');
  const [metaDesc, setMetaDesc] = useState('');
  const fileNames = Object.keys(files);

  const createProject = () => {
    const template = templates.find((item) => item.id === selectedTemplate);
    if (!template) {
      toast('Pick a starter template first.');
      return;
    }
    const name = projectName.trim() || template.name;
    setBusy('create');
    void window.rift.publisher
      .createProject(template.id, name)
      .then((result) => {
        if (!result.ok || !result.path || !result.files) {
          toast(result.error || 'Could not create the project folder.');
          return;
        }
        setProjectPath(result.path);
        setFiles(result.files);
        setActiveFile(Object.keys(result.files)[0] ?? '');
        setValidation(null);
        setPkg(null);
        setDirty(false);
        const meta = manifestDefaults(result.files);
        setMetaName(meta.name);
        setMetaVersion(meta.version);
        setMetaDesc(meta.description);
        toast('Project created. The folder is in Documents/Rift Extensions.');
      })
      .catch(() => toast('Could not create the project folder.'))
      .finally(() => setBusy(''));
  };

  const editFile = (content: string) => {
    setFiles((current) => ({ ...current, [activeFile]: content }));
    setDirty(true);
  };

  const addFile = () => {
    const clean = newFileName.trim().replace(/[\\/]/g, '');
    if (!clean) {
      toast('Type a file name first, for example popup.js.');
      return;
    }
    if (files[clean] !== undefined) {
      toast('That file already exists.');
      setActiveFile(clean);
      setNewFileName('');
      setAddingFile(false);
      return;
    }
    setFiles((current) => ({ ...current, [clean]: '' }));
    setActiveFile(clean);
    setDirty(true);
    setNewFileName('');
    setAddingFile(false);
  };

  const save = () => {
    if (!projectPath) {
      toast('Create or open a project first.');
      return;
    }
    setBusy('save');
    void window.rift.publisher
      .saveProject(projectPath, files)
      .then((result) => {
        if (result.ok) {
          setDirty(false);
          toast('Files saved to disk.');
        } else {
          toast(result.error || 'Could not save the project.');
        }
      })
      .catch(() => toast('Could not save the project.'))
      .finally(() => setBusy(''));
  };

  const validate = () => {
    setBusy('validate');
    void window.rift.publisher
      .validate({ files })
      .then((result) => {
        setValidation(result);
        toast(result.ok ? 'Validation passed with no errors.' : 'Validation found problems. See the list below.');
      })
      .catch(() => toast('Could not validate the files.'))
      .finally(() => setBusy(''));
  };

  const pack = () => {
    if (dirty && projectPath) save();
    setBusy('package');
    setPkg(null);
    void window.rift.publisher
      .package({
        name: metaName || defaults.name || projectName || 'rift-extension',
        version: metaVersion || defaults.version || '1.0.0',
        description: metaDesc || defaults.description || '',
        files,
        makeCrx
      })
      .then((result) => {
        setPkg(result);
        if (result.ok) toast('Extension packaged.');
        else toast(result.error || 'Packaging failed. Fix the validation errors and try again.');
      })
      .catch(() => toast('Packaging failed.'))
      .finally(() => setBusy(''));
  };

  const install = () => {
    const target = pkg?.directory || projectPath;
    if (!target) return;
    void window.rift.extensions
      .installPath(target)
      .then((result) => {
        if (result.ok) toast(`Installed ${result.extension?.name ?? 'extension'} into Rift.`);
        else toast(result.error || 'Rift could not load that extension.');
      })
      .catch(() => toast('Rift could not load that extension.'));
  };

  const toneOf = (severity: IssueTone): 'danger' | 'warn' | 'neutral' => (severity === 'error' ? 'danger' : severity === 'warning' ? 'warn' : 'neutral');
  const riskTone = (risk: 'low' | 'medium' | 'high'): 'ok' | 'warn' | 'danger' => (risk === 'low' ? 'ok' : risk === 'medium' ? 'warn' : 'danger');

  return (
    <div className="page">
      <PageHeader
        icon="package"
        title="Extension Publisher Studio"
        subtitle="Build, check, test, and package your own Manifest V3 extension right inside Rift. Nothing is uploaded anywhere unless you choose to share it."
        actions={
          <Button icon="puzzle" onClick={() => openRoute('rift://extensions', true)}>
            My extensions
          </Button>
        }
      />

      <Card title="1. Pick a starter template" icon="sparkles" desc="Each template creates a ready-to-load extension folder in Documents/Rift Extensions.">
        {templates.length === 0 ? (
          <EmptyState icon="package" title="No templates loaded" hint="The templates come from Rift itself. Try reopening this page." />
        ) : (
          <>
            <div className="choice-grid">
              {templates.map((template) => {
                const active = template.id === selectedTemplate;
                return (
                  <button
                    key={template.id}
                    type="button"
                    className={cx('choice-card', active && 'is-active')}
                    onClick={() => setSelectedTemplate(template.id)}
                  >
                    <span className="choice-text">
                      <span className="choice-title">
                        {template.name}
                        {active ? <Badge tone="accent">Selected</Badge> : null}
                      </span>
                      <span className="choice-desc">{template.description}</span>
                    </span>
                    {active ? <Icon name="check" size={18} /> : null}
                  </button>
                );
              })}
            </div>
            <div className="inline-form">
              <input
                className="input"
                type="text"
                placeholder="Project name (for example My Stream Overlay)"
                value={projectName}
                onChange={(event) => setProjectName(event.target.value)}
              />
              <Button variant="primary" icon="plus" onClick={createProject} disabled={busy === 'create'}>
                {busy === 'create' ? 'Creating…' : 'Create project'}
              </Button>
            </div>
            {projectPath ? (
              <div className="kv-row">
                <span className="kv-label">Project folder</span>
                <code className="kv-value">{projectPath}</code>
              </div>
            ) : null}
          </>
        )}
      </Card>

      {fileNames.length > 0 ? (
        <>
          <Card
            title="2. Edit your files"
            icon="code"
            desc="Pick a file tab, make your changes, then click Save. manifest.json holds the extension name, version, and permissions."
            actions={
              <div className="row-actions">
                <Button icon="plus" onClick={() => setAddingFile(!addingFile)}>
                  New file
                </Button>
                <Button variant="primary" icon="download" onClick={save} disabled={busy === 'save' || !projectPath}>
                  {busy === 'save' ? 'Saving…' : dirty ? 'Save changes' : 'Saved'}
                </Button>
              </div>
            }
          >
            {addingFile ? (
              <div className="inline-form">
                <input
                  className="input"
                  type="text"
                  placeholder="New file name, for example popup.js"
                  value={newFileName}
                  onChange={(event) => setNewFileName(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') addFile();
                    if (event.key === 'Escape') setAddingFile(false);
                  }}
                />
                <Button variant="primary" icon="check" onClick={addFile}>
                  Add file
                </Button>
              </div>
            ) : null}
            <div className="file-tabs" role="tablist">
              {fileNames.map((name) => (
                <button
                  key={name}
                  type="button"
                  role="tab"
                  aria-selected={name === activeFile}
                  className={cx('file-tab', name === activeFile && 'is-active')}
                  onClick={() => setActiveFile(name)}
                >
                  {name}
                </button>
              ))}
            </div>
            <textarea
              className="code-area"
              rows={18}
              spellCheck={false}
              aria-label={`Contents of ${activeFile}`}
              value={files[activeFile] ?? ''}
              onChange={(event) => editFile(event.target.value)}
            />
            {validation ? (
              <p className="switch-hint">
                <Icon name="warning" size={13} /> Files changed since the last check. Click Validate again before packaging.
              </p>
            ) : null}
          </Card>

          <Card title="3. Validate and audit" icon="shieldCheck" desc="Checks manifest.json syntax, required fields, icons, and explains every permission in plain English.">
            <div className="row-actions">
              <Button variant="primary" icon="shieldCheck" onClick={validate} disabled={busy === 'validate'}>
                {busy === 'validate' ? 'Checking…' : 'Validate manifest and permissions'}
              </Button>
            </div>
            {validation ? (
              <div className="validation-box">
                <div className="row-actions">
                  <Badge tone={validation.ok ? 'ok' : 'danger'}>{validation.ok ? 'Ready to package' : 'Fix errors before packaging'}</Badge>
                  <Badge tone="neutral">{validation.issues.length} issue{validation.issues.length === 1 ? '' : 's'}</Badge>
                </div>
                {validation.issues.length > 0 ? (
                  <ul className="issue-list">
                    {validation.issues.map((issue, index) => (
                      <li key={`${issue.code}-${index}`} className="issue-row">
                        <Badge tone={toneOf(issue.severity)}>{issue.severity}</Badge>
                        <span className="issue-text">
                          {issue.path ? <code>{issue.path}</code> : null} {issue.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="switch-hint">No issues found. The manifest looks clean.</p>
                )}
                {validation.permissions.length > 0 ? (
                  <div className="perm-audit">
                    <h4 className="mini-title">Permission audit</h4>
                    {validation.permissions.map((perm) => (
                      <div key={perm.permission} className="perm-row">
                        <Badge tone={riskTone(perm.risk)}>{perm.risk} risk</Badge>
                        <code className="perm-name">{perm.permission}</code>
                        <span className="perm-explain">{perm.explanation}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {validation.manifest ? (
                  <details className="raw-manifest">
                    <summary>Raw manifest inspection</summary>
                    <pre className="code-block">{JSON.stringify(validation.manifest, null, 2)}</pre>
                  </details>
                ) : null}
              </div>
            ) : (
              <p className="switch-hint">Run validation to see warnings, permission risk, and the parsed manifest.</p>
            )}
          </Card>

          <Card title="4. Package and install" icon="package" desc="Builds a plain folder, a .zip, and a signed .crx you can share with friends or load in other Chromium browsers.">
            <div className="kv-row">
              <span className="kv-label">Extension name</span>
              <input className="input" type="text" value={metaName || defaults.name} onChange={(event) => setMetaName(event.target.value)} placeholder="My Extension" />
            </div>
            <div className="kv-row">
              <span className="kv-label">Version</span>
              <input className="input" type="text" value={metaVersion || defaults.version} onChange={(event) => setMetaVersion(event.target.value)} placeholder="1.0.0" />
            </div>
            <div className="kv-row">
              <span className="kv-label">Description</span>
              <input className="input" type="text" value={metaDesc || defaults.description} onChange={(event) => setMetaDesc(event.target.value)} placeholder="What your extension does, in one line." />
            </div>
            <div className="row-actions">
              <Button variant="primary" icon="package" onClick={pack} disabled={busy === 'package'}>
                {busy === 'package' ? 'Packaging…' : 'Package extension'}
              </Button>
              <label className="check-line">
                <input type="checkbox" checked={makeCrx} onChange={(event) => setMakeCrx(event.target.checked)} />
                <span>Also build a signed .crx file</span>
              </label>
            </div>
            {pkg ? (
              pkg.ok ? (
                <div className="pkg-result">
                  <Badge tone="ok">Package ready</Badge>
                  <div className="kv-row">
                    <span className="kv-label">Folder</span>
                    <code className="kv-value">{pkg.directory}</code>
                  </div>
                  {pkg.zipPath ? (
                    <div className="kv-row">
                      <span className="kv-label">Zip file</span>
                      <code className="kv-value">{pkg.zipPath}</code>
                    </div>
                  ) : null}
                  {pkg.crxPath ? (
                    <div className="kv-row">
                      <span className="kv-label">CRX file</span>
                      <code className="kv-value">{pkg.crxPath}</code>
                    </div>
                  ) : null}
                  {pkg.extensionId ? (
                    <div className="kv-row">
                      <span className="kv-label">Extension ID</span>
                      <code className="kv-value">{pkg.extensionId}</code>
                    </div>
                  ) : null}
                  <div className="row-actions">
                    <Button icon="folder" onClick={() => void window.rift.publisher.openFolder(pkg.directory || projectPath)}>
                      Open folder
                    </Button>
                    <Button variant="primary" icon="play" onClick={install}>
                      Install into Rift
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="validation-box">
                  <Badge tone="danger">Packaging failed</Badge>
                  <p className="switch-hint">{pkg.error || 'Check the manifest and try again.'}</p>
                </div>
              )
            ) : null}
          </Card>
        </>
      ) : (
        <Card>
          <EmptyState
            icon="rocket"
            title="Your project will appear here"
            hint="Pick a template above, give it a name, and click Create project to start editing files."
          />
        </Card>
      )}
    </div>
  );
}

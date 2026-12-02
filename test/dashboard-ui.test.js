"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");

test("ECLIPSE dashboard navigation points to real panels and inline script parses",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)?.[1];
  assert.ok(script,"dashboard inline script exists");
  assert.doesNotThrow(()=>new vm.Script(script));
  const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]));
  const navTargets=[...html.matchAll(/href="#([^"]+)"/g)].map(match=>match[1]);
  assert.ok(navTargets.length>=10,"desktop and mobile navigation links exist");
  for(const target of navTargets) assert.ok(ids.has(target),"navigation target exists: "+target);
  assert.match(html,/--bg:#07080b/);
  assert.match(html,/--accent:#c75a6a/);
  assert.match(html,/ECLIPSE Test Bot/);
});

test("owner License Control supports persistent pre-registration and one-time activation codes",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  for(const id of ["workspace-licenses","licensePanel","licenseCreateForm","licenseApp","licenseLabel","licenseRepository","licenseInstallationId","createLicenseInstallation","licenseActivationResult","licenseCreatedId","licenseCreatedCode","licenseInstallations","refreshLicenseInstallations"]) {
    assert.ok(html.includes('id="'+id+'"'),"License Control element exists: "+id);
  }
  assert.match(html,/data-workspace-link="licenses"/);
  assert.match(html,/ECLIPSE_INSTALLATION_ID/);
  assert.match(html,/ECLIPSE_ACTIVATION_CODE/);
  assert.match(html,/loadLicenseInstallations/);
  assert.match(html,/\/api\/dashboard\/security\/installations/);
  assert.match(html,/Copy both credentials before leaving this page/);
  assert.match(html,/loadCountdownReceiptSettings\(\),loadLicenseInstallations\(\)/,"owner unlock refreshes the license registry");
});

test("dashboard management key is available globally rather than hidden inside Raid Mode",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  const access=html.indexOf('class="dashboard-access"');
  const raid=html.indexOf('id="raidModePanel"');
  assert.ok(access>=0 && raid>access,"global dashboard access panel appears before feature modules");
  assert.match(html,/id="raidApiKey"/);
  assert.match(html,/id="unlockDashboard"/);
  assert.match(html,/id="clearDashboardKey"/);
  assert.match(html,/async function unlockDashboard\(\)/);
  assert.match(html,/X-ECLIPSE-DASHBOARD-KEY/);
  assert.match(html,/const ownerKey=\$\("raidApiKey"\)\?\.value\?\.trim\(\)/);
  assert.match(html,/ECLIPSE_DASHBOARD_API_KEY/);
});

test("dashboard parity navigation and appearance controls are available on desktop and mobile",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  assert.match(html,/COMMAND CENTER/);
  assert.match(html,/BOT MANAGEMENT/);
  assert.match(html,/SYSTEM/);
  assert.match(html,/id="appearancePanel"/);
  assert.match(html,/data-theme="burgundy"/);
  assert.match(html,/data-theme="cyan"/);
  assert.match(html,/data-theme="gold"/);
  assert.match(html,/id="customAccent"/);
  assert.match(html,/id="applyCustomAccent"/);
  assert.match(html,/href="#appearancePanel"><span>◐<\/span>Theme<\/a>/);
  assert.match(html,/localStorage\.setItem\("eclipse-testbot-accent"/);
  assert.doesNotMatch(html,/(?:localStorage|sessionStorage)\.setItem\([^)]*(?:raidApiKey|DASHBOARD_API_KEY)/i);
});

test("activity center supports local search and event-type filtering",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  for(const id of ["eventSearch","eventType","clearEventFilters","eventCount","events"]) assert.ok(html.includes('id="'+id+'"'));
  assert.ok(html.includes("function renderEvents()"));
  assert.ok(html.includes('addEventListener("input",renderEvents)'));
});
test("dashboard has selected-group Banat ON and OFF controls",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  for(const id of ["banatControlPanel","banatControlGroup","banatControlStatus","banatTurnOn","banatTurnOff","banatRefreshStatus","banatControlMessage"]) assert.ok(html.includes('id="'+id+'"'),"Banat control exists: "+id);
  assert.match(html,/href="#banatControlPanel"/);
  assert.ok(html.includes("async function setBanatControl(mode)"));
  assert.ok(html.includes("/api/dashboard/settings/group"));
  assert.match(html,/banatMode:mode/);
  assert.match(html,/INHERIT · command controlled/);
  assert.match(html,/Select group, then toggle Banat/);
  const banatHandler=html.match(/async function setBanatControl\(mode\)\{([\s\S]*?)\n  \}/)?.[1]||"";
  assert.ok(banatHandler.includes("/api/dashboard/settings/group"));
  assert.equal(banatHandler.includes("/api/dashboard/bot/"),false);
});

test("dashboard feature modules each occupy their own full-width row",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  assert.match(html,/main\.wrap > \.grid > \.card:not\(#overview\):not\(#runtimePanel\)\s*\{[^}]*grid-column:\s*1\s*\/\s*-1\s*!important/s);
  assert.match(html,/@media \(max-width: 850px\)[\s\S]*?main\.wrap > \.grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s);
});

test("dashboard exposes seconds-based reply delay and sequential Spam Mode list controls",()=>{
  const html=fs.readFileSync(path.join(__dirname,"..","dashboard.html"),"utf8");
  assert.match(html,/Reply delay seconds/);
  assert.match(html,/Number\(\$\("groupReplyDelay"\)\.value\)\*1000/);
  for(const id of ["spamMessage","spamInterval","spamStart","spamStop","spamRefresh","spamStatus"]) assert.ok(html.includes('id="'+id+'"'),"Spam Mode control exists: "+id);
  assert.match(html,/intervalSeconds<2/);
  assert.match(html,/min="2" max="3600"/);
  assert.match(html,/Add one message per numbered line/);
  assert.ok(html.includes("numbered/list entry"));
  assert.match(html,/separate message/);
  assert.match(html,/Up to 1,000 messages/);
  assert.doesNotMatch(html,/spamMaxMessages|maxMessages>100|unlimited Spam Mode/);
});

#!/usr/bin/env node
'use strict';

const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

const OUTPUT_DIR = path.join(__dirname, '..', 'reports');
const OUTPUT_FILE = path.join(OUTPUT_DIR, 'ai-security-research.pdf');

const COLORS = {
  black: '#1a1a1a',
  darkGray: '#333333',
  mediumGray: '#555555',
  lightGray: '#888888',
  veryLightGray: '#e0e0e0',
  backgroundGray: '#f5f5f5',
  primary: '#1a3a5c',       // Deep navy blue
  primaryLight: '#2a5a8c',
  accent: '#c0392b',        // Dark red accent
  accentLight: '#e74c3c',
  white: '#ffffff',
  tableHeader: '#1a3a5c',
  tableRowAlt: '#f0f4f8',
  tableRowWhite: '#ffffff',
  tableBorder: '#ccd6e0',
  linkBlue: '#2471a3',
};

const FONTS = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
  italic: 'Helvetica-Oblique',
  boldItalic: 'Helvetica-BoldOblique',
};

const PAGE = {
  width: 612,
  height: 792,
  marginTop: 72,
  marginBottom: 80,
  marginLeft: 60,
  marginRight: 60,
};

const CONTENT_WIDTH = PAGE.width - PAGE.marginLeft - PAGE.marginRight;

// ---------------------------------------------------------------------------
// Helper functions
// ---------------------------------------------------------------------------

let currentPage = 0;
const tocEntries = [];

function addFooter(doc) {
  const footerY = PAGE.height - 50;
  doc.save();
  doc.moveTo(PAGE.marginLeft, footerY - 10)
    .lineTo(PAGE.width - PAGE.marginRight, footerY - 10)
    .strokeColor(COLORS.veryLightGray)
    .lineWidth(0.5)
    .stroke();
  doc.font(FONTS.regular)
    .fontSize(8)
    .fillColor(COLORS.lightGray)
    .text('Zapat CyberNewsletter \u2014 AI Security Research Report', PAGE.marginLeft, footerY, {
      width: CONTENT_WIDTH / 2,
      align: 'left',
    });
  doc.font(FONTS.regular)
    .fontSize(8)
    .fillColor(COLORS.lightGray)
    .text(`Page ${currentPage}`, PAGE.width / 2, footerY, {
      width: CONTENT_WIDTH / 2,
      align: 'right',
    });
  doc.restore();
}

function newPage(doc) {
  doc.addPage({
    size: 'LETTER',
    margins: {
      top: PAGE.marginTop,
      bottom: PAGE.marginBottom,
      left: PAGE.marginLeft,
      right: PAGE.marginRight,
    },
  });
  currentPage++;
  addFooter(doc);
}

function ensureSpace(doc, needed) {
  if (doc.y + needed > PAGE.height - PAGE.marginBottom - 10) {
    newPage(doc);
  }
}

function sectionHeader(doc, number, title, tocLabel) {
  ensureSpace(doc, 60);
  doc.moveDown(0.8);

  // Accent bar
  doc.save();
  doc.rect(PAGE.marginLeft, doc.y, 4, 22).fill(COLORS.accent);
  doc.restore();

  const label = tocLabel || `${number}. ${title}`;
  tocEntries.push({ label, page: currentPage });

  doc.font(FONTS.bold)
    .fontSize(18)
    .fillColor(COLORS.primary)
    .text(`${number}. ${title}`, PAGE.marginLeft + 14, doc.y + 2, { width: CONTENT_WIDTH - 14 });

  doc.moveDown(0.3);

  // Underline
  doc.moveTo(PAGE.marginLeft, doc.y)
    .lineTo(PAGE.marginLeft + CONTENT_WIDTH, doc.y)
    .strokeColor(COLORS.veryLightGray)
    .lineWidth(1)
    .stroke();

  doc.moveDown(0.5);
}

function subHeader(doc, title) {
  ensureSpace(doc, 45);
  doc.moveDown(0.5);
  doc.font(FONTS.bold)
    .fontSize(13)
    .fillColor(COLORS.primaryLight)
    .text(title, PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH });
  doc.moveDown(0.3);
}

function subSubHeader(doc, title) {
  ensureSpace(doc, 35);
  doc.moveDown(0.3);
  doc.font(FONTS.bold)
    .fontSize(11)
    .fillColor(COLORS.darkGray)
    .text(title, PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH });
  doc.moveDown(0.2);
}

function bodyText(doc, text) {
  ensureSpace(doc, 30);
  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(text, PAGE.marginLeft, doc.y, {
      width: CONTENT_WIDTH,
      align: 'justify',
      lineGap: 3,
    });
  doc.moveDown(0.3);
}

function bulletPoint(doc, text, indent) {
  indent = indent || 0;
  ensureSpace(doc, 25);
  const bulletX = PAGE.marginLeft + 10 + indent;
  const textX = bulletX + 12;
  const textWidth = CONTENT_WIDTH - 22 - indent;

  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.accent)
    .text('\u2022', bulletX, doc.y, { continued: false });

  // Move back up to align text with bullet
  doc.moveUp(1);
  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(text, textX, doc.y, { width: textWidth, lineGap: 2 });
  doc.moveDown(0.15);
}

function numberedItem(doc, num, text) {
  ensureSpace(doc, 25);
  const numX = PAGE.marginLeft + 10;
  const textX = numX + 18;
  const textWidth = CONTENT_WIDTH - 28;

  doc.font(FONTS.bold)
    .fontSize(10)
    .fillColor(COLORS.primaryLight)
    .text(`${num}.`, numX, doc.y);

  doc.moveUp(1);
  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(text, textX, doc.y, { width: textWidth, lineGap: 2 });
  doc.moveDown(0.15);
}

function boldInlineText(doc, boldPart, normalPart) {
  ensureSpace(doc, 25);
  doc.font(FONTS.bold)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(boldPart, PAGE.marginLeft, doc.y, { continued: true, width: CONTENT_WIDTH, lineGap: 3 })
    .font(FONTS.regular)
    .text(normalPart, { width: CONTENT_WIDTH, lineGap: 3 });
  doc.moveDown(0.2);
}

function statCallout(doc, statistic, description) {
  ensureSpace(doc, 50);
  const boxY = doc.y;
  const boxHeight = 40;

  doc.save();
  doc.roundedRect(PAGE.marginLeft + 10, boxY, CONTENT_WIDTH - 20, boxHeight, 4)
    .fill(COLORS.backgroundGray);
  doc.restore();

  doc.font(FONTS.bold)
    .fontSize(13)
    .fillColor(COLORS.accent)
    .text(statistic, PAGE.marginLeft + 20, boxY + 6, { continued: true, width: CONTENT_WIDTH - 40 })
    .font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(` \u2014 ${description}`, { width: CONTENT_WIDTH - 40 });

  doc.y = boxY + boxHeight + 8;
}

function drawTable(doc, headers, rows, colWidths) {
  const tableX = PAGE.marginLeft;
  const rowHeight = 24;
  const cellPadding = 6;
  const totalWidth = colWidths.reduce((a, b) => a + b, 0);

  // Ensure space for at least header + 2 rows
  ensureSpace(doc, rowHeight * 3 + 10);

  let y = doc.y;

  // Header row
  doc.save();
  doc.rect(tableX, y, totalWidth, rowHeight).fill(COLORS.tableHeader);
  doc.restore();

  let x = tableX;
  headers.forEach((header, i) => {
    doc.font(FONTS.bold)
      .fontSize(9)
      .fillColor(COLORS.white)
      .text(header, x + cellPadding, y + 7, { width: colWidths[i] - cellPadding * 2 });
    x += colWidths[i];
  });

  y += rowHeight;

  // Data rows
  rows.forEach((row, rowIndex) => {
    if (y + rowHeight > PAGE.height - PAGE.marginBottom - 10) {
      newPage(doc);
      y = doc.y;
      // Redraw header on new page
      doc.save();
      doc.rect(tableX, y, totalWidth, rowHeight).fill(COLORS.tableHeader);
      doc.restore();
      let hx = tableX;
      headers.forEach((header, i) => {
        doc.font(FONTS.bold)
          .fontSize(9)
          .fillColor(COLORS.white)
          .text(header, hx + cellPadding, y + 7, { width: colWidths[i] - cellPadding * 2 });
        hx += colWidths[i];
      });
      y += rowHeight;
    }

    const bgColor = rowIndex % 2 === 0 ? COLORS.tableRowAlt : COLORS.tableRowWhite;
    doc.save();
    doc.rect(tableX, y, totalWidth, rowHeight).fill(bgColor);
    // border bottom
    doc.moveTo(tableX, y + rowHeight)
      .lineTo(tableX + totalWidth, y + rowHeight)
      .strokeColor(COLORS.tableBorder)
      .lineWidth(0.5)
      .stroke();
    doc.restore();

    x = tableX;
    row.forEach((cell, i) => {
      doc.font(FONTS.regular)
        .fontSize(9)
        .fillColor(COLORS.darkGray)
        .text(cell, x + cellPadding, y + 7, { width: colWidths[i] - cellPadding * 2 });
      x += colWidths[i];
    });

    y += rowHeight;
  });

  // Table border
  doc.save();
  doc.rect(tableX, doc.y, totalWidth, y - doc.y)
    .strokeColor(COLORS.tableBorder)
    .lineWidth(0.5)
    .stroke();
  doc.restore();

  doc.y = y + 10;
}

function caseStudyBlock(doc, title, text) {
  ensureSpace(doc, 80);

  const startY = doc.y;

  // Left accent bar placeholder - draw after measuring text height
  doc.font(FONTS.bold)
    .fontSize(11)
    .fillColor(COLORS.primary)
    .text(title, PAGE.marginLeft + 16, doc.y, { width: CONTENT_WIDTH - 20 });

  doc.moveDown(0.15);

  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.darkGray)
    .text(text, PAGE.marginLeft + 16, doc.y, { width: CONTENT_WIDTH - 20, align: 'justify', lineGap: 2 });

  const endY = doc.y;

  // Draw accent bar
  doc.save();
  doc.rect(PAGE.marginLeft, startY - 2, 4, endY - startY + 6).fill(COLORS.primaryLight);
  doc.restore();

  doc.moveDown(0.6);
}

// ---------------------------------------------------------------------------
// Main PDF generation
// ---------------------------------------------------------------------------

function generate() {
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  }

  const doc = new PDFDocument({
    size: 'LETTER',
    margins: {
      top: PAGE.marginTop,
      bottom: PAGE.marginBottom,
      left: PAGE.marginLeft,
      right: PAGE.marginRight,
    },
    info: {
      Title: 'AI Security Research Report',
      Author: 'Zapat CyberNewsletter',
      Subject: 'Comprehensive AI Security Risk Assessment and Remediation Guide',
      Keywords: 'AI security, cybersecurity, risk management, NIST, OWASP',
      CreationDate: new Date('2026-03-11'),
    },
    autoFirstPage: false,
    bufferPages: true,
  });

  const stream = fs.createWriteStream(OUTPUT_FILE);
  doc.pipe(stream);

  // =========================================================================
  // TITLE PAGE
  // =========================================================================

  doc.addPage({
    size: 'LETTER',
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
  });
  currentPage++;

  // Full-page background
  doc.rect(0, 0, PAGE.width, PAGE.height).fill(COLORS.primary);

  // Top accent stripe
  doc.rect(0, 0, PAGE.width, 8).fill(COLORS.accent);

  // Decorative geometric element
  doc.save();
  doc.opacity(0.1);
  doc.rect(350, 100, 300, 300).fill(COLORS.white);
  doc.rect(380, 130, 300, 300).fill(COLORS.white);
  doc.restore();

  // Branding
  doc.font(FONTS.bold)
    .fontSize(14)
    .fillColor(COLORS.white)
    .opacity(0.8)
    .text('ZAPAT CYBERNEWSLETTER', 60, 100, { characterSpacing: 4 });

  doc.opacity(1);

  // Divider line
  doc.moveTo(60, 140).lineTo(250, 140).strokeColor(COLORS.accent).lineWidth(3).stroke();

  // Main title
  doc.font(FONTS.bold)
    .fontSize(38)
    .fillColor(COLORS.white)
    .text('AI Security', 60, 200, { width: 500 });

  doc.font(FONTS.bold)
    .fontSize(38)
    .fillColor(COLORS.white)
    .text('Research Report', 60, doc.y, { width: 500 });

  doc.moveDown(1);

  // Subtitle
  doc.font(FONTS.regular)
    .fontSize(14)
    .fillColor(COLORS.white)
    .opacity(0.85)
    .text('Comprehensive Risk Assessment & Remediation Guide', 60, doc.y, { width: 450 });

  doc.moveDown(0.5);
  doc.font(FONTS.regular)
    .fontSize(14)
    .fillColor(COLORS.white)
    .text('Supply Chain | Employee | Customer-Facing Threats', 60, doc.y, { width: 450 });

  doc.opacity(1);

  // Date block
  doc.moveTo(60, 500).lineTo(200, 500).strokeColor(COLORS.accent).lineWidth(2).stroke();

  doc.font(FONTS.bold)
    .fontSize(16)
    .fillColor(COLORS.white)
    .text('March 2026', 60, 520);

  // Bottom info
  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.white)
    .opacity(0.7)
    .text('Prepared for security leaders, CISOs, and executive stakeholders', 60, 680, { width: 400 });

  doc.font(FONTS.regular)
    .fontSize(10)
    .fillColor(COLORS.white)
    .text('Classification: For Authorized Distribution', 60, 700, { width: 400 });

  doc.opacity(1);

  // Bottom accent stripe
  doc.rect(0, PAGE.height - 8, PAGE.width, 8).fill(COLORS.accent);

  // =========================================================================
  // TABLE OF CONTENTS PAGE
  // =========================================================================

  newPage(doc);

  doc.font(FONTS.bold)
    .fontSize(22)
    .fillColor(COLORS.primary)
    .text('Table of Contents', PAGE.marginLeft, PAGE.marginTop);

  doc.moveDown(0.3);
  doc.moveTo(PAGE.marginLeft, doc.y)
    .lineTo(PAGE.marginLeft + 200, doc.y)
    .strokeColor(COLORS.accent)
    .lineWidth(2)
    .stroke();

  doc.moveDown(1);

  const tocItems = [
    { num: '1', title: 'Executive Summary', indent: 0 },
    { num: '2', title: 'The "So What" Factor \u2014 Why AI Security Matters Now', indent: 0 },
    { num: '3', title: 'Consequences of Inaction', indent: 0 },
    { num: '4', title: 'Comprehensive AI Risk Taxonomy', indent: 0 },
    { num: '4.1', title: 'Supply Chain Risks', indent: 1 },
    { num: '4.2', title: 'Employee Risks', indent: 1 },
    { num: '4.3', title: 'Customer-Facing Risks', indent: 1 },
    { num: '5', title: 'Real-World Case Studies', indent: 0 },
    { num: '6', title: 'Remediation Strategies & Frameworks', indent: 0 },
    { num: '7', title: 'Actionable Recommendations by Stakeholder', indent: 0 },
    { num: '8', title: 'Sources', indent: 0 },
  ];

  tocItems.forEach((item) => {
    const leftIndent = PAGE.marginLeft + (item.indent * 20);
    const fontSize = item.indent === 0 ? 11 : 10;
    const font = item.indent === 0 ? FONTS.bold : FONTS.regular;
    const color = item.indent === 0 ? COLORS.primary : COLORS.mediumGray;

    doc.font(font)
      .fontSize(fontSize)
      .fillColor(color)
      .text(`${item.num}`, leftIndent, doc.y, { continued: true, width: 30 })
      .font(font)
      .text(`    ${item.title}`, { width: CONTENT_WIDTH - 30 - (item.indent * 20) });

    doc.moveDown(0.3);
  });

  // =========================================================================
  // SECTION 1: EXECUTIVE SUMMARY
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '1', 'Executive Summary');

  bodyText(doc, 'Artificial intelligence is no longer a future concern \u2014 it is an active, rapidly expanding attack surface that demands immediate attention from every organization. The convergence of agentic AI deployment, shadow AI proliferation, and increasingly sophisticated AI-powered attacks has created a threat landscape that traditional cybersecurity frameworks were never designed to address.');

  bodyText(doc, 'This report provides a comprehensive analysis of AI security risks across the enterprise, organized by supply chain, employee, and customer-facing vectors. It synthesizes findings from over 20 leading cybersecurity research organizations, regulatory bodies, and industry reports to deliver an actionable threat assessment for security leaders.');

  bodyText(doc, 'The data is unambiguous: organizations that delay AI security investment face compounding financial, regulatory, and reputational consequences. AI-specific data breaches now average $4.80 million per incident, affecting 73% of companies surveyed. Meanwhile, 83% of organizations have planned agentic AI deployments, but only 29% feel security-ready. This gap between adoption velocity and security maturity represents the defining cybersecurity challenge of 2026.');

  bodyText(doc, 'This report concludes with specific remediation strategies mapped to the NIST AI Risk Management Framework, OWASP Top 10 for LLMs, and the emerging MAESTRO framework for autonomous AI threats, alongside actionable recommendations for CISOs, security teams, executives, employees, and vendor management professionals.');

  // Key findings callout
  doc.moveDown(0.5);
  ensureSpace(doc, 120);

  const calloutY = doc.y;
  doc.save();
  doc.roundedRect(PAGE.marginLeft + 5, calloutY, CONTENT_WIDTH - 10, 110, 4)
    .fill(COLORS.backgroundGray);
  doc.rect(PAGE.marginLeft + 5, calloutY, 4, 110).fill(COLORS.accent);
  doc.restore();

  doc.font(FONTS.bold)
    .fontSize(11)
    .fillColor(COLORS.accent)
    .text('KEY FINDINGS AT A GLANCE', PAGE.marginLeft + 20, calloutY + 10, { width: CONTENT_WIDTH - 40 });

  doc.moveDown(0.3);
  const findings = [
    '83% of organizations plan agentic AI deployment; only 29% feel security-ready',
    'AI-specific breaches average $4.80M per incident, affecting 73% of companies',
    'AI security incidents rose 56.4% year-over-year (Stanford HAI)',
    'Shadow AI breaches cost $670K more than traditional incidents',
    'Insider risk costs reached $10.3M annually \u2014 up 17% YoY',
  ];

  findings.forEach((f) => {
    doc.font(FONTS.regular)
      .fontSize(9)
      .fillColor(COLORS.darkGray)
      .text(`\u2022  ${f}`, PAGE.marginLeft + 20, doc.y, { width: CONTENT_WIDTH - 40 });
    doc.moveDown(0.1);
  });

  doc.y = calloutY + 118;

  // =========================================================================
  // SECTION 2: THE "SO WHAT" FACTOR
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '2', 'The "So What" Factor \u2014 Why AI Security Matters Now');

  bodyText(doc, 'The urgency of AI security is no longer theoretical. Multiple independent research streams confirm that AI-related threats are escalating faster than organizational defenses can adapt.');

  subHeader(doc, 'Adoption Outpacing Security');
  bodyText(doc, 'According to the Cisco State of AI Security 2026 Report, 83% of organizations have planned or initiated agentic AI deployments. However, only 29% report feeling adequately prepared to secure these systems. This 54-percentage-point gap between adoption intent and security readiness represents the single largest vulnerability in the modern enterprise.');

  statCallout(doc, '83%', 'of organizations plan agentic AI deployment, yet only 29% feel security-ready (Cisco 2026)');

  subHeader(doc, 'Financial Impact');
  bodyText(doc, 'AI-specific data breaches now carry an average cost of $4.80 million per incident, according to IBM\'s 2026 X-Force Threat Index. This figure exceeds the general data breach average and reflects the unique complexity of AI-related incidents, which often involve novel attack vectors, prolonged dwell times, and difficult-to-quantify data exposure.');

  statCallout(doc, '$4.80M', 'average cost per AI-specific data breach; 73% of companies experienced at least one incident');

  bodyText(doc, '73% of companies surveyed reported experiencing at least one AI-related security incident in the past 12 months, establishing AI security failures as a mainstream rather than edge-case concern.');

  subHeader(doc, 'Accelerating Threat Velocity');
  bodyText(doc, 'The Stanford HAI AI Index 2025 documented a 56.4% year-over-year increase in AI-related security incidents. This rate of acceleration exceeds the growth rate of traditional cyber threats and reflects both the expanding attack surface created by AI adoption and the increasing sophistication of AI-powered attack tools.');

  statCallout(doc, '56.4%', 'year-over-year increase in AI-related security incidents (Stanford HAI 2025)');

  subHeader(doc, 'Shadow AI as a Multiplier');
  bodyText(doc, 'Shadow AI \u2014 the use of unauthorized AI tools by employees \u2014 has emerged as a particularly costly threat vector. Organizations experiencing shadow AI-related breaches face costs averaging $670,000 more than traditional security incidents. This premium reflects the difficulty of detecting, containing, and remediating breaches involving tools that security teams did not know existed in their environment.');

  subHeader(doc, 'Insider Risk Escalation');
  bodyText(doc, 'Insider risk costs have reached $10.3 million annually per organization, representing a 17% year-over-year increase according to the Ponemon 2026 Insider Threat Cost Report. AI is a key driver of this escalation, both as a tool that amplifies the impact of insider actions and as a new category of insider risk through autonomous AI agents operating with excessive privileges.');

  statCallout(doc, '$10.3M', 'annual insider risk cost per organization \u2014 a 17% YoY increase (Ponemon 2026)');

  // =========================================================================
  // SECTION 3: CONSEQUENCES OF INACTION
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '3', 'Consequences of Inaction');

  bodyText(doc, 'Organizations that fail to address AI security face consequences across three domains: regulatory, financial, and reputational.');

  subHeader(doc, 'Regulatory Penalties');
  bodyText(doc, 'The regulatory landscape for AI has crystallized rapidly. Multiple jurisdictions have enacted or are actively implementing AI-specific legislation with significant financial penalties:');

  drawTable(doc,
    ['Regulation', 'Jurisdiction', 'Maximum Penalty'],
    [
      ['EU AI Act', 'European Union', '\u20AC35M or 7% of global turnover'],
      ['GDPR (AI applications)', 'European Union', '4% of global turnover'],
      ['NY RAISE Act', 'New York, USA', '$10M first offense; $30M repeat'],
      ['Colorado AI Act', 'Colorado, USA', 'Effective June 2026'],
    ],
    [180, 150, 162]
  );

  bodyText(doc, 'The FTC\'s "Operation AI Comply" is already actively targeting organizations engaged in deceptive AI practices, signaling that US enforcement is not waiting for comprehensive federal legislation.');

  bodyText(doc, 'In a landmark precedent, Italy\'s data protection authority fined OpenAI \u20AC15 million for GDPR violations related to training data processing, establishing that AI model development itself falls within regulatory scope.');

  bodyText(doc, 'The SEC has elevated AI governance above cryptocurrency in its 2026 examination priorities, making AI security a board-level fiduciary concern for publicly traded companies.');

  subHeader(doc, 'Reputational Damage');
  bodyText(doc, 'High-profile AI security failures have demonstrated that reputational damage can be swift and severe:');

  bulletPoint(doc, 'Samsung\'s ChatGPT leak exposed confidential semiconductor manufacturing code when engineers used the public AI tool for code optimization, resulting in an immediate global policy overhaul and lasting reputational harm.');
  bulletPoint(doc, 'Chevrolet\'s chatbot exploit allowed users to manipulate a customer-facing AI into agreeing to sell a Tahoe for $1, generating viral negative coverage and raising questions about AI deployment governance.');

  subHeader(doc, 'Compounding Costs');
  bodyText(doc, 'The consequences of inaction are not static \u2014 they compound. Organizations that delay AI security investment face simultaneously increasing regulatory exposure, expanding shadow AI footprints, and growing technical debt as AI systems become more deeply embedded in business processes without adequate security controls.');

  // =========================================================================
  // SECTION 4: COMPREHENSIVE AI RISK TAXONOMY
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '4', 'Comprehensive AI Risk Taxonomy');

  bodyText(doc, 'AI risks span three primary domains \u2014 supply chain, employee, and customer-facing. Each domain presents distinct threat vectors requiring tailored detection and mitigation strategies. The following taxonomy provides a structured assessment of risks across all three domains.');

  // Risk comparison table
  subHeader(doc, 'Risk Domain Overview');

  drawTable(doc,
    ['Risk Domain', 'Key Threat Vectors', 'Impact Scale', 'Detection Difficulty'],
    [
      ['Supply Chain', 'Model poisoning, dependency tampering', 'Systemic / Cascading', 'Very High'],
      ['Employee', 'Shadow AI, data leakage, deepfakes', 'Organizational', 'High'],
      ['Customer-Facing', 'Prompt injection, privacy violations', 'Individual / Brand', 'Moderate to High'],
    ],
    [110, 170, 110, 102]
  );

  // --- 4.1 Supply Chain ---
  subHeader(doc, '4.1 Supply Chain Risks');
  bodyText(doc, 'AI supply chain risks represent a systemic threat that extends beyond any single organization\'s boundaries. The interconnected nature of AI development \u2014 relying on shared models, datasets, libraries, and infrastructure \u2014 creates cascading vulnerability chains.');

  subSubHeader(doc, 'Model Poisoning and Training Data Manipulation');
  bodyText(doc, 'Attackers can compromise AI systems at their foundation by manipulating training data. Poisoned models may function normally during testing but contain hidden behaviors that activate under specific conditions. This attack vector is particularly dangerous because it can be introduced upstream in the supply chain and propagate to every downstream consumer of the affected model or dataset.');

  subSubHeader(doc, 'Third-Party Dependency Tampering');
  bodyText(doc, 'The OWASP MCP (Model Context Protocol) Top 10 identifies third-party dependency tampering as a critical risk. AI systems typically depend on dozens of libraries, pre-trained components, and data pipelines, each representing a potential point of compromise. A single tampered dependency can grant attackers persistent access to model inference, training pipelines, or the data flowing through them.');

  subSubHeader(doc, 'Open-Source AI Component Compromise');
  bodyText(doc, 'The scale of open-source AI compromise is staggering: over 300,000 ChatGPT credentials have been discovered on dark web marketplaces, according to threat intelligence reports. These credentials provide direct access to conversation histories, API keys, and organizational data that users have shared with AI systems.');

  statCallout(doc, '300,000+', 'ChatGPT credentials discovered on dark web marketplaces');

  subSubHeader(doc, 'Transfer Learning Attacks on Pre-Trained Models');
  bodyText(doc, 'Transfer learning \u2014 the practice of fine-tuning pre-trained models for specific tasks \u2014 introduces a trust dependency on the base model\'s integrity. Attackers who compromise popular pre-trained models can embed vulnerabilities that survive the fine-tuning process, affecting every organization that builds upon them.');

  subSubHeader(doc, 'AI-Generated Package Hallucination Attacks');
  bodyText(doc, 'A novel supply chain vector has emerged: attackers create real software packages with names that AI coding assistants commonly hallucinate. When developers trust AI-generated code suggestions that reference these packages, they unknowingly introduce malicious dependencies into their applications.');

  subSubHeader(doc, 'Unvetted AI-Powered Code in CI/CD Pipelines');
  bodyText(doc, 'AI code generation tools are increasingly integrated into continuous integration and continuous deployment pipelines without adequate security review. Code generated by AI may contain subtle vulnerabilities, hardcoded credentials, or logic flaws that bypass traditional code review processes because reviewers assume AI-generated code is trustworthy.');

  subSubHeader(doc, 'Geopolitical Supply Chain Disruption');
  bodyText(doc, 'AI supply chains have significant geopolitical dimensions. Concentration of AI hardware manufacturing, training data sources, and model development in specific jurisdictions creates strategic vulnerabilities. Export controls, sanctions, and geopolitical tensions can disrupt access to critical AI components, forcing organizations onto less-vetted alternatives.');

  // --- 4.2 Employee Risks ---
  newPage(doc);
  subHeader(doc, '4.2 Employee Risks');
  bodyText(doc, 'Employee-related AI risks span the spectrum from negligent use to sophisticated insider threats amplified by AI capabilities.');

  subSubHeader(doc, 'Shadow AI Usage');
  bodyText(doc, 'Shadow AI has reached epidemic proportions. Cisco reports that 41% of employees use unapproved generative AI tools, while the State of Shadow AI Report places this figure above 80%. The discrepancy likely reflects differences in methodology, but both figures indicate that unauthorized AI use is a majority behavior rather than an outlier.');

  statCallout(doc, '41\u201380%+', 'of employees use unapproved GenAI tools (Cisco / State of Shadow AI Report)');

  subSubHeader(doc, 'Data Leakage Through Public AI Tools');
  bodyText(doc, 'Netskope research reveals that 47% of employees using AI tools do so through personal accounts, completely bypassing organizational data loss prevention controls. Sensitive data shared with public AI services may be retained for model training, accessed by the service provider\'s employees, or exposed through future security breaches of the AI platform itself.');

  subSubHeader(doc, 'AI Agent Insider Threats');
  bodyText(doc, 'As organizations deploy AI agents with access to internal systems, a new category of insider threat has emerged. 44% of firms surveyed report increased data theft risk from AI agents. Unlike human insiders, AI agents can operate at machine speed, access data at scale, and may be manipulated through prompt injection or configuration tampering without triggering traditional insider threat indicators.');

  subSubHeader(doc, 'Deepfake-Enabled Vishing');
  bodyText(doc, 'Voice phishing attacks enhanced by deepfake technology experienced a 1,600% surge in Q1 2025. AI-generated voice clones can convincingly impersonate executives, customers, or trusted partners, enabling social engineering attacks that defeat voice-based authentication and human judgment.');

  statCallout(doc, '1,600%', 'surge in deepfake-enabled vishing attacks in Q1 2025');

  subSubHeader(doc, 'Negligent AI Use');
  bodyText(doc, 'The annual cost of negligent insider activity has reached $10.3 million per organization. This includes employees who inadvertently expose sensitive data through AI tools, use AI outputs without verification (leading to errors in critical processes), or fail to follow AI acceptable use policies due to inadequate training.');

  subSubHeader(doc, 'Nation-State Insider Threats Adapting Through AI');
  bodyText(doc, 'Nation-state threat actors, including documented DPRK (North Korea) operations, are leveraging AI to enhance insider threat campaigns. AI enables more convincing social engineering, automated credential theft, and the ability to maintain persistent access while evading behavioral analytics.');

  subSubHeader(doc, 'Unmanaged AI Agents Wired to Internal Databases');
  bodyText(doc, 'Organizations are deploying AI agents with direct database access for productivity purposes without implementing audit logging, access controls, or behavioral monitoring. These unmanaged agents represent a significant blind spot \u2014 they can exfiltrate data, modify records, or serve as pivot points for lateral movement without generating the security telemetry needed for detection.');

  // --- 4.3 Customer-Facing Risks ---
  newPage(doc);
  subHeader(doc, '4.3 Customer-Facing Risks');
  bodyText(doc, 'Customer-facing AI systems introduce risks that directly impact the people and organizations that businesses serve.');

  subSubHeader(doc, 'Adversarial Input Manipulation');
  bodyText(doc, 'Attackers can craft inputs specifically designed to cause AI security systems to misclassify threats or overlook malicious activity. In customer-facing contexts, this can mean bypassing fraud detection, evading content moderation, or manipulating recommendation systems.');

  subSubHeader(doc, 'Prompt Injection Attacks on Customer-Facing Chatbots');
  bodyText(doc, 'Prompt injection remains one of the most prevalent attack vectors against customer-facing AI. Attackers craft inputs that override the chatbot\'s intended behavior, potentially extracting system prompts, accessing backend data, or causing the AI to perform unauthorized actions on behalf of the attacker.');

  subSubHeader(doc, 'Privacy Violations Through Model Memorization');
  bodyText(doc, 'Large language models can memorize portions of their training data and reproduce them in response to carefully crafted queries. Membership inference attacks can determine whether a specific individual\'s data was included in the training set. Both attack classes represent privacy violations that may trigger regulatory action under GDPR, CCPA, and emerging AI-specific regulations.');

  subSubHeader(doc, 'Model Inversion Attacks');
  bodyText(doc, 'Model inversion attacks allow adversaries to reconstruct sensitive input data from model outputs. In healthcare AI, researchers have demonstrated the ability to reconstruct patient facial images and medical records from diagnostic models. This attack class threatens any AI system that processes sensitive personal data.');

  subSubHeader(doc, 'Deepfake Fraud Targeting Customers');
  bodyText(doc, 'The $18.5 million Hong Kong voice-cloning scam demonstrated the financial impact of deepfake fraud at scale. Attackers used AI-generated voice clones to impersonate a company executive during a video call, convincing finance staff to transfer funds. As deepfake technology becomes more accessible, customers face increasing risk of AI-enabled fraud conducted in their name or targeting them directly.');

  statCallout(doc, '$18.5M', 'lost in Hong Kong voice-cloning deepfake scam \u2014 one of the largest AI fraud incidents');

  subSubHeader(doc, 'Facial Recognition Wrongful Identification');
  bodyText(doc, 'AI-powered facial recognition systems have documented accuracy disparities across demographic groups, leading to wrongful identifications that disproportionately affect minorities. For organizations deploying facial recognition in customer-facing contexts, these errors create legal liability, reputational risk, and direct harm to affected individuals.');

  subSubHeader(doc, 'AI-Generated Hallucinated Personal Data');
  bodyText(doc, 'AI systems can generate plausible but entirely fabricated personal information in their outputs. When these hallucinations involve real individuals \u2014 attributing false statements, fabricating criminal records, or generating fictitious professional histories \u2014 the affected individuals suffer tangible harm, and the deploying organization faces liability.');

  subSubHeader(doc, 'Chatbot Manipulation');
  bodyText(doc, 'The Chevrolet chatbot incident, where users manipulated a dealership AI into agreeing to sell a Tahoe for $1, illustrates the risk of deploying AI systems that can be socially engineered into making commitments the organization never intended. While this example was relatively benign, the same attack class can be applied to financial services, healthcare, and other high-stakes domains.');

  // =========================================================================
  // SECTION 5: REAL-WORLD CASE STUDIES
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '5', 'Real-World Case Studies');

  bodyText(doc, 'The following case studies illustrate the breadth and severity of AI security incidents across different organizational contexts and attack vectors.');

  caseStudyBlock(doc,
    'Case Study 1: Anthropic \u2014 First AI-Orchestrated Cyber Espionage Campaign (September 2025)',
    'In September 2025, Anthropic disclosed what is believed to be the first documented case of an AI system being used to orchestrate a sustained cyber espionage campaign. The incident demonstrated that AI can serve not merely as a tool within an attack chain but as the primary orchestrating intelligence, coordinating reconnaissance, exploitation, and data exfiltration across multiple targets. This case fundamentally shifted the threat model for AI security, establishing that AI systems themselves can be weaponized as autonomous attack platforms.'
  );

  caseStudyBlock(doc,
    'Case Study 2: Samsung \u2014 Confidential Code Leaked via ChatGPT',
    'Samsung engineers used ChatGPT to optimize semiconductor manufacturing code, inadvertently uploading proprietary source code to OpenAI\'s servers. The leak included sensitive chip design data and internal meeting notes. Samsung responded by banning generative AI tool use across the organization, but the data exposure had already occurred. This incident catalyzed enterprise-wide shadow AI policies across the technology sector and remains the most widely cited example of negligent AI data leakage.'
  );

  caseStudyBlock(doc,
    'Case Study 3: McDonald\'s McHire \u2014 Default Credentials on AI Hiring Platform',
    'McDonald\'s AI-powered hiring platform, McHire, was discovered to have been deployed with default administrative credentials. This vulnerability exposed candidate personal data and hiring decision metadata. The incident highlighted the security risks of rapidly deploying AI-powered SaaS platforms without adequate security configuration review, particularly when those platforms process sensitive personal data subject to employment law protections.'
  );

  caseStudyBlock(doc,
    'Case Study 4: UNC6395 \u2014 Stolen OAuth Tokens Compromised 700+ Organizations',
    'The threat actor group designated UNC6395 exploited stolen OAuth tokens to compromise more than 700 organizations through SaaS platform integrations. This campaign demonstrated the cascading nature of supply chain attacks in the AI era, where a single compromised authentication token can propagate access across an entire ecosystem of interconnected services. Many of the affected organizations had no direct relationship with the initial point of compromise.'
  );

  caseStudyBlock(doc,
    'Case Study 5: OpenAI Plugin Ecosystem Attack',
    'An attack on the OpenAI plugin ecosystem compromised 47 enterprise deployments, maintaining persistent undetected access for approximately 6 months. The attackers exploited the trust relationship between ChatGPT and its plugin ecosystem to access enterprise data, execute actions on behalf of users, and exfiltrate sensitive information. This incident exposed the security implications of AI platform extensibility and the difficulty of maintaining security boundaries in plugin architectures.'
  );

  // =========================================================================
  // SECTION 6: REMEDIATION STRATEGIES & FRAMEWORKS
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '6', 'Remediation Strategies & Frameworks');

  subHeader(doc, 'NIST AI Risk Management Framework (AI RMF)');
  bodyText(doc, 'The NIST AI RMF provides a structured approach organized into four core functions:');

  bulletPoint(doc, 'Govern: Establish AI governance structures, policies, and accountability. Create an AI governance committee with cross-functional representation including security, legal, privacy, and business stakeholders.');
  bulletPoint(doc, 'Map: Identify and document all AI systems, their data flows, dependencies, and risk profiles. Maintain a comprehensive AI asset inventory that includes shadow AI discovered through monitoring.');
  bulletPoint(doc, 'Measure: Implement metrics and assessment methodologies to quantify AI risk. Conduct regular adversarial testing, bias audits, and security assessments.');
  bulletPoint(doc, 'Manage: Deploy controls, monitoring, and response capabilities proportional to measured risk. Establish incident response procedures specific to AI system failures and compromises.');

  subHeader(doc, 'NIST Cybersecurity Framework Profile for AI (December 2025 Draft)');
  bodyText(doc, 'The December 2025 draft NIST CSF Profile for AI extends the traditional cybersecurity framework to address AI-specific concerns, including model integrity, training data provenance, inference security, and AI system lifecycle management. Organizations should begin mapping their current controls to this profile in anticipation of its finalization.');

  subHeader(doc, 'OWASP Top 10 for LLMs and Agentic AI Applications');
  bodyText(doc, 'The OWASP Top 10 for LLMs provides a prioritized list of the most critical security risks in large language model applications:');

  drawTable(doc,
    ['Rank', 'Risk Category', 'Severity'],
    [
      ['1', 'Prompt Injection', 'Critical'],
      ['2', 'Sensitive Information Disclosure', 'Critical'],
      ['3', 'Supply Chain Vulnerabilities', 'High'],
      ['4', 'Data and Model Poisoning', 'High'],
      ['5', 'Improper Output Handling', 'High'],
      ['6', 'Excessive Agency', 'High'],
      ['7', 'System Prompt Leakage', 'Medium'],
      ['8', 'Vector and Embedding Weaknesses', 'Medium'],
      ['9', 'Misinformation', 'Medium'],
      ['10', 'Unbounded Consumption', 'Medium'],
    ],
    [60, 280, 152]
  );

  bodyText(doc, 'Organizations should use this framework as a minimum baseline for securing any LLM-powered application.');

  subHeader(doc, 'MAESTRO Framework for Autonomous AI Threats');
  bodyText(doc, 'The MAESTRO framework addresses the unique security challenges posed by autonomous AI systems and agents. It provides assessment methodologies for evaluating the risk of AI systems that can take independent actions, make decisions without human oversight, and interact with other systems autonomously. As agentic AI deployment accelerates, MAESTRO becomes an essential complement to existing frameworks.');

  subHeader(doc, 'Zero Trust for Non-Human Entities');
  bodyText(doc, 'Traditional Zero Trust architectures must be extended to cover AI agents and automated systems. This includes:');

  bulletPoint(doc, 'Unique identity and authentication for every AI agent');
  bulletPoint(doc, 'Least-privilege access controls enforced at the API level');
  bulletPoint(doc, 'Continuous behavioral monitoring of AI agent actions');
  bulletPoint(doc, 'Automated revocation of AI agent credentials upon anomaly detection');

  subHeader(doc, 'Tactical Controls');

  drawTable(doc,
    ['Control Category', 'Specific Measures'],
    [
      ['Input Sanitization', 'Validate and sanitize all inputs to AI systems; implement prompt injection defenses'],
      ['Output Filtering', 'Screen AI outputs for sensitive data, PII, and hallucinated content before delivery'],
      ['Dependency Pinning', 'Pin all AI model versions and library dependencies; verify checksums'],
      ['Adversarial Red-Teaming', 'Conduct regular adversarial testing with updated attack methodologies'],
      ['Continuous Monitoring', 'Deploy AI-specific monitoring for model drift, anomalous queries, and exfiltration'],
      ['AI Asset Inventory', 'Maintain a comprehensive, continuously updated inventory of all AI systems'],
    ],
    [150, 342]
  );

  subHeader(doc, 'Key Metrics');
  bodyText(doc, 'Organizations should track the following AI security metrics to measure program effectiveness:');

  bulletPoint(doc, 'MTTD (Mean Time to Detect): Time to detect AI-specific security incidents, including model compromise, data poisoning, and prompt injection attacks.');
  bulletPoint(doc, 'Adversarial Test Coverage: Percentage of AI systems that have undergone adversarial testing within the current assessment period.');
  bulletPoint(doc, 'Model SBOM Completeness: Percentage of deployed AI models with complete Software Bills of Materials documenting all dependencies, training data sources, and configuration parameters.');

  // =========================================================================
  // SECTION 7: ACTIONABLE RECOMMENDATIONS BY STAKEHOLDER
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '7', 'Actionable Recommendations by Stakeholder');

  subHeader(doc, 'For CISOs');
  numberedItem(doc, 1, 'Establish an AI Security Governance Committee with authority over AI deployment decisions.');
  numberedItem(doc, 2, 'Commission an immediate AI asset inventory, including shadow AI discovery.');
  numberedItem(doc, 3, 'Integrate AI-specific threat models into the enterprise risk register.');
  numberedItem(doc, 4, 'Allocate dedicated budget for AI security tooling, training, and red-teaming.');
  numberedItem(doc, 5, 'Develop AI-specific incident response playbooks.');
  numberedItem(doc, 6, 'Report AI security posture to the board quarterly.');

  subHeader(doc, 'For Security Teams');
  numberedItem(doc, 1, 'Implement AI-specific monitoring and detection capabilities.');
  numberedItem(doc, 2, 'Develop expertise in adversarial machine learning and prompt injection testing.');
  numberedItem(doc, 3, 'Extend vulnerability management programs to cover AI models, training data, and inference pipelines.');
  numberedItem(doc, 4, 'Deploy data loss prevention controls specifically configured for AI tool interactions.');
  numberedItem(doc, 5, 'Conduct regular penetration testing of customer-facing AI systems.');
  numberedItem(doc, 6, 'Establish secure AI development guidelines for engineering teams.');

  subHeader(doc, 'For Executives');
  numberedItem(doc, 1, 'Treat AI governance as a fiduciary responsibility, not a technical concern.');
  numberedItem(doc, 2, 'Ensure legal and compliance teams are staffed with AI regulation expertise.');
  numberedItem(doc, 3, 'Require AI security assessments before approving new AI initiatives.');
  numberedItem(doc, 4, 'Fund AI security proportionally to AI investment \u2014 not as an afterthought.');
  numberedItem(doc, 5, 'Establish clear accountability for AI-related incidents at the executive level.');

  subHeader(doc, 'For Employees');
  numberedItem(doc, 1, 'Use only approved AI tools through sanctioned organizational channels.');
  numberedItem(doc, 2, 'Never input sensitive, proprietary, or personal data into public AI systems.');
  numberedItem(doc, 3, 'Verify AI-generated outputs before using them in any business context.');
  numberedItem(doc, 4, 'Report suspected shadow AI use and AI-related security concerns.');
  numberedItem(doc, 5, 'Complete AI security awareness training and stay current on policy updates.');

  subHeader(doc, 'For Vendor Management');
  numberedItem(doc, 1, 'Include AI security requirements in all vendor contracts and SLAs.');
  numberedItem(doc, 2, 'Require AI-specific SOC 2 controls or equivalent attestations from AI vendors.');
  numberedItem(doc, 3, 'Audit vendor AI systems for compliance with organizational security standards.');
  numberedItem(doc, 4, 'Establish data processing agreements that explicitly address AI training data use.');
  numberedItem(doc, 5, 'Implement continuous monitoring of vendor AI system security posture.');
  numberedItem(doc, 6, 'Require model SBOMs and dependency transparency from AI vendors.');

  // =========================================================================
  // SECTION 8: SOURCES
  // =========================================================================

  newPage(doc);
  sectionHeader(doc, '8', 'Sources');

  const sources = [
    'Cisco State of AI Security 2026 Report',
    'IBM 2026 X-Force Threat Index',
    'OWASP Top 10 for Agentic AI Security',
    'NIST Cybersecurity Framework Profile for AI',
    'NIST AI Risk Management Framework',
    'PurpleSec Top AI Security Risks 2026',
    'SentinelOne Top 14 AI Security Risks 2026',
    'Netwrix 12 Shadow AI Security Risks 2026',
    'DTEX 2026 Cybersecurity Predictions: Insider Risk',
    'Infosecurity Magazine: Geopolitics, Supply Chains, Shadow AI',
    'Kiteworks AI Regulation 2026 Compliance Guide',
    'Adversa AI 2025 Security Incidents Report',
    'ISACA: Avoiding AI Pitfalls in 2026',
    'Anthropic: Disrupting AI-Orchestrated Espionage',
    'Wiz: AI Supply Chain Security',
    'Datadog: Abusing AI Supply Chains',
    'Trend Micro: Exploiting Trust in Open-Source AI',
    'Corporate Compliance Insights: 2026 Operational Guide',
    'Microsoft Cyber Pulse AI Security Report',
    'WEF Global Cybersecurity Outlook 2026',
    'Stanford HAI AI Index',
  ];

  sources.forEach((source, i) => {
    ensureSpace(doc, 20);
    doc.font(FONTS.regular)
      .fontSize(10)
      .fillColor(COLORS.mediumGray)
      .text(`${i + 1}.`, PAGE.marginLeft + 10, doc.y, { continued: true, width: 25 });
    doc.font(FONTS.regular)
      .fontSize(10)
      .fillColor(COLORS.darkGray)
      .text(`  ${source}`, { width: CONTENT_WIDTH - 35 });
    doc.moveDown(0.15);
  });

  // =========================================================================
  // CLOSING PAGE
  // =========================================================================

  newPage(doc);

  doc.moveDown(4);

  // Centered closing block
  doc.font(FONTS.bold)
    .fontSize(20)
    .fillColor(COLORS.primary)
    .text('Zapat CyberNewsletter', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  doc.moveDown(0.5);

  doc.moveTo(PAGE.width / 2 - 60, doc.y)
    .lineTo(PAGE.width / 2 + 60, doc.y)
    .strokeColor(COLORS.accent)
    .lineWidth(2)
    .stroke();

  doc.moveDown(1);

  doc.font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.mediumGray)
    .text('AI Security Research Report', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  doc.moveDown(0.3);

  doc.font(FONTS.regular)
    .fontSize(11)
    .fillColor(COLORS.mediumGray)
    .text('March 2026', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  doc.moveDown(2);

  doc.font(FONTS.italic)
    .fontSize(9)
    .fillColor(COLORS.lightGray)
    .text('This report was prepared by Zapat CyberNewsletter for informational purposes.', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  doc.moveDown(0.2);

  doc.font(FONTS.italic)
    .fontSize(9)
    .fillColor(COLORS.lightGray)
    .text('Organizations should consult with qualified cybersecurity professionals before implementing security recommendations.', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  doc.moveDown(2);

  doc.font(FONTS.regular)
    .fontSize(8)
    .fillColor(COLORS.lightGray)
    .text('Classification: For Authorized Distribution', PAGE.marginLeft, doc.y, { width: CONTENT_WIDTH, align: 'center' });

  // =========================================================================
  // Finalize
  // =========================================================================

  doc.end();

  return new Promise((resolve, reject) => {
    stream.on('finish', () => {
      const stats = fs.statSync(OUTPUT_FILE);
      console.log(`PDF generated successfully: ${OUTPUT_FILE}`);
      console.log(`File size: ${(stats.size / 1024).toFixed(1)} KB`);
      resolve(OUTPUT_FILE);
    });
    stream.on('error', reject);
  });
}

// Run if executed directly
if (require.main === module) {
  generate()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('PDF generation failed:', err);
      process.exit(1);
    });
}

module.exports = { generate };

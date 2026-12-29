const Boom = require("@hapi/boom");
const fs = require("node:fs");
const path = require("node:path");
const Handlebars = require("handlebars");

// Configs
const transporter = require("../../config/nodemailer");

// Environment Variables
const env = require("../../config/env");

const TEMPLATE_DIR = path.resolve(__dirname, "../../templates/email");

const TEMPLATE_NAME_REGEX = /^[a-zA-Z0-9_-]+$/;

const templateCache = new Map();

let partialsRegistered = false;

/**
 * Validates a template name to prevent directory traversal.
 */
const validateTemplateName = (name) => {
  if (typeof name !== "string" || !TEMPLATE_NAME_REGEX.test(name)) {
    throw Boom.badRequest("Invalid email template name");
  }

  return name;
};

/**
 * Reads an email template from disk.
 */
const readTemplate = (name) => {
  const templateName = validateTemplateName(name);
  const filePath = path.join(TEMPLATE_DIR, `${templateName}.hbs`);

  try {
    return fs.readFileSync(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
      throw Boom.notFound(`Email template '${templateName}' was not found`);
    }

    throw Boom.internal(`Unable to read email template '${templateName}'`);
  }
};

/**
 * Registers shared Handlebars partials.
 *
 * Partial files must start with an underscore:
 * _header.hbs -> {{> header}}
 */
const registerPartials = () => {
  if (partialsRegistered) {
    return;
  }

  try {
    const files = fs.readdirSync(TEMPLATE_DIR);

    const partialFiles = files.filter((file) => file.startsWith("_") && file.endsWith(".hbs"));

    for (const file of partialFiles) {
      const partialName = file.slice(1, -4);
      const filePath = path.join(TEMPLATE_DIR, file);

      const source = fs.readFileSync(filePath, "utf8");

      Handlebars.registerPartial(partialName, source);
    }

    partialsRegistered = true;
  } catch (error) {
    throw Boom.internal("Unable to register email template partials");
  }
};

/**
 * Compiles and caches an email template.
 */
const compileTemplate = (name) => {
  const templateName = validateTemplateName(name);

  if (templateCache.has(templateName)) {
    return templateCache.get(templateName);
  }

  registerPartials();

  try {
    const source = readTemplate(templateName);

    const compiledTemplate = Handlebars.compile(source, {
      noEscape: false,
    });

    templateCache.set(templateName, compiledTemplate);

    return compiledTemplate;
  } catch (error) {
    if (Boom.isBoom(error)) throw error;

    throw Boom.internal(`Email template '${templateName}' could not be compiled`);
  }
};

/**
 * Renders an email template inside the shared layout.
 *
 * Business logic passes plain data and never handles HTML.
 */
exports.render = (templateName, context = {}) => {
  try {
    const data = {
      appName: env.APP_NAME,
      dashboardUrl: env.APP_URL,
      ...context,
    };

    const body = compileTemplate(templateName)(data);

    return compileTemplate("layout")({
      ...data,
      body,
      subject: data.subject || env.APP_NAME,
    });
  } catch (error) {
    if (Boom.isBoom(error)) throw error;

    throw Boom.internal(`Unable to render email template '${templateName}'`);
  }
};

/**
 * Decodes common HTML entities.
 */
const decodeHtmlEntities = (value) => {
  const entities = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&quot;": '"',
    "&apos;": "'",
    "&#39;": "'",
    "&lt;": "<",
    "&gt;": ">",
    "&middot;": "-",
  };

  return value.replace(/&(?:nbsp|amp|quot|apos|lt|gt|middot);|&#(?:x[0-9a-f]+|\d+);/gi, (entity) => {
    const normalized = entity.toLowerCase();

    if (entities[normalized] !== undefined) {
      return entities[normalized];
    }

    const isHex = normalized.startsWith("&#x");
    const codePoint = Number.parseInt(normalized.slice(isHex ? 3 : 2, -1), isHex ? 16 : 10);

    if (!Number.isInteger(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
      return entity;
    }

    try {
      return String.fromCodePoint(codePoint);
    } catch {
      return entity;
    }
  });
};

/**
 * Converts rendered HTML into a basic plain-text alternative.
 */
exports.toPlainText = (html) => {
  if (typeof html !== "string" || !html) return "";

  return decodeHtmlEntities(
    html
      // Remove comments.
      .replace(/<!--[\s\S]*?-->/g, "")

      // Remove scripts and styles.
      .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "")

      // Preserve line breaks.
      .replace(/<br\s*\/?>/gi, "\n")

      // Add line breaks after block elements.
      .replace(/<\/(p|div|h[1-6]|tr|table|section|article|header|footer|li)>/gi, "\n")

      // Remove remaining HTML tags.
      .replace(/<[^>]*>/g, "")

      // Normalize whitespace.
      .replace(/\r\n?/g, "\n")
      .replace(/[ \t]+/g, " ")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n"),
  )
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
};

exports.verifySMTP = async (smtp) => {
  try {
    await transporter(smtp).verify();
  } catch (error) {
    const errors = {
      EAUTH: "Invalid email credentials",
      ESOCKET: "Failed to connect to email server",
      ETIMEDOUT: "Connection timeout",
      ECONNECTION: "Failed to connect to email server",
    };

    throw Boom.badRequest(errors[error.code] || "Failed to verify email configuration");
  }
};

exports.sendMail = async (emailMessage, smtp) => {
  try {
    const email = await transporter(smtp).sendMail(emailMessage);

    return {
      message: `Email successfully sent to: ${email.accepted.join(", ")}`,
    };
  } catch (error) {
    console.log("Error sending email:", error);
    if (error.code === "EENVELOPE") {
      if (error.responseCode === 550) {
        if (error.response?.includes("Sender verify failed")) {
          throw Boom.badRequest("Invalid email address");
        }

        if (error.rejected?.length) {
          throw Boom.badRequest(`Recipient rejected: ${error.rejected.join(", ")}`);
        }

        throw Boom.badRequest("Email rejected");
      }
    }

    if (error.code === "EAUTH") {
      throw Boom.badRequest("Invalid email credentials");
    }

    if (error.code === "ECONNECTION") {
      throw Boom.serverUnavailable("Failed to connect to email server");
    }

    throw Boom.badImplementation(error.message || "Failed to send email");
  }
};

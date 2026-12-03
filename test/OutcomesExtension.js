const http = require('http');
const should = require('should');

const shared = require('./shared');
const lti = require('../');
const pkg = require('../package.json');
const HMAC_SHA1 = require('../src/hmac-sha1');
const utils = require('../src/utils');

describe('LTI.Extensions.Outcomes', () => {
  before(() => {
    this.server = shared.outcomesWebServer();
    this.provider = new lti.Provider('key', 'secret');

    this.server.listen(1337, '127.0.0.1');

    const req = {
      url: '/test',
      method: 'POST',
      body: {
        ext_outcome_data_values_accepted: 'text,url',
        lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
        lis_result_sourcedid: '12',
        lti_message_type: 'basic-lti-launch-request',
        lti_version: 'LTI-1p0',
      },
      get() {
        return 'localhost';
      },
    };

    this.provider.parse_request(req);
  });

  after(() => {
    this.server.close();
    this.server = null;
  });

  describe('replace', () => {
    it('should be able to send a valid request', next => {
      this.provider.outcome_service.send_replace_result(0.5, (err, result) => {
          should.not.exist(err);
          result.should.equal(true);
          next();
      });
    });

    it('should handle a result higher than 1', () => {
      this.provider.outcome_service.send_replace_result(5, (err, result) => {
          should.exist(err);
          result.should.equal(false);
      });
    });

    it('should handle a result lower than 0', () => {
      this.provider.outcome_service.send_replace_result(-5, (err, result) => {
          should.exist(err);
          result.should.equal(false);
      });
    });

    it('should handle a result that is undefined', () => {
      this.provider.outcome_service.send_replace_result(null, (err, result) => {
          should.exist(err);
          result.should.equal(false);
      });
    });

    it('should be able to send a text payload', () => {
      this.provider.outcome_service.send_replace_result_with_text(
        0.5,
        'Hello, world!',
        (err, result) => {
          should.not.exist(err);
          result.should.equal(true);
        }
      );
    });

    it('should be able to send a text payload', () => {
      this.provider.outcome_service.send_replace_result_with_url(
        0.5,
        'http://test.com',
        (err, result) => {
          should.not.exist(err);
          result.should.equal(true);
        }
      );
    });

    it('should not be able to send a payload that the consumer does not support', () => {
      const provider = new lti.Provider('key', 'secret');
      provider.parse_request({
        body: {
          ext_outcome_data_values_accepted: 'url',
          lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
          lis_result_sourcedid: '12',
        },
      });

      provider.outcome_service.send_replace_result_with_text(
        0.5,
        'Hello, world!',
        (err, result) => {
          should.exist(err);
          result.should.equal(false);
        }
      );
    });

    it('should return the error message from the response', next => {
      const provider = new lti.Provider('key', 'wrong_secret');
      provider.parse_request({
        body: {
          lis_outcome_service_url: 'http://127.0.0.1:1337/service/url',
          lis_result_sourcedid: '12',
        },
      });

      provider.outcome_service.send_replace_result(0, (err, result) => {
        should.exist(err);
        err.message.should.equal('The signature provided is not valid');
        result.should.equal(false);
        next();
      });
    });
  });

  describe('read', () => {
    it('should be able to read a result given an id', next => {
      this.provider.outcome_service.send_read_result((err, result) => {
        should.not.exist(err);
        result.should.equal(0.5);
        next();
      });
    });
  });

  describe('request headers', () => {
    const OAUTH_PARAM_KEYS = [
      'oauth_version',
      'oauth_nonce',
      'oauth_timestamp',
      'oauth_consumer_key',
      'oauth_body_hash',
      'oauth_signature_method',
    ];
    const service_url = 'http://127.0.0.1:1339/service/url';

    const successXml =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<imsx_POXEnvelopeResponse xmlns="http://www.imsglobal.org/services/ltiv1p1/xsd/imsoms_v1p0">' +
      '<imsx_POXHeader><imsx_POXResponseHeaderInfo><imsx_statusInfo>' +
      '<imsx_codeMajor>success</imsx_codeMajor>' +
      '</imsx_statusInfo></imsx_POXResponseHeaderInfo></imsx_POXHeader>' +
      '<imsx_POXBody/></imsx_POXEnvelopeResponse>';

    const parseAuthorization = header => {
      const params = {};
      for (let param of header.replace(/^OAuth /, '').split(',')) {
        const idx = param.indexOf('=');
        params[param.slice(0, idx)] = decodeURIComponent(
          param.slice(idx + 2, param.length - 1)
        );
      }
      delete params.realm;
      return params;
    };

    let captured;
    let signedParamKeys;
    let captureServer;

    before(next => {
      captureServer = http.createServer((req, res) => {
        let body = '';
        req.setEncoding('utf8');
        req.on('data', chunk => (body += chunk));
        req.on('end', () => {
          captured = { headers: req.headers, body };
          res.writeHead(200, { 'Content-Type': 'application/xml' });
          res.end(successXml);
        });
      });
      captureServer.listen(1339, '127.0.0.1', next);
    });

    after(() => captureServer.close());

    beforeEach(next => {
      captured = null;
      signedParamKeys = null;

      class RecordingSigner extends HMAC_SHA1 {
        build_signature_raw(req_url, parsed_url, method, params, secret) {
          signedParamKeys = Object.keys(params);
          return super.build_signature_raw(
            req_url,
            parsed_url,
            method,
            params,
            secret
          );
        }
      }

      const service = new lti.Extensions.Outcomes.OutcomeService({
        consumer_key: 'key',
        consumer_secret: 'secret',
        service_url,
        source_did: '12',
        signer: new RecordingSigner(),
      });

      service.send_replace_result(0.5, (err, result) => {
        should.not.exist(err);
        result.should.equal(true);
        next();
      });
    });

    it('should send a User-Agent naming the package version', () => {
      should(captured.headers['user-agent']).equal(
        `Annoto-LTI/${pkg.version}`
      );
    });

    it('should keep Content-Type and Content-Length unchanged', () => {
      captured.headers['content-type'].should.equal('application/xml');
      captured.headers['content-length'].should.equal(
        String(Buffer.byteLength(captured.body))
      );
    });

    it('should sign only the OAuth parameters', () => {
      signedParamKeys.should.eql(OAUTH_PARAM_KEYS);
    });

    it('should put only OAuth parameters in the Authorization header', () => {
      const params = parseAuthorization(captured.headers.authorization);
      Object.keys(params).should.eql(
        OAUTH_PARAM_KEYS.concat('oauth_signature')
      );
    });

    it('should sign a base string built from the OAuth parameters alone', () => {
      const params = parseAuthorization(captured.headers.authorization);
      const signature = params.oauth_signature;
      delete params.oauth_signature;

      const expected = new HMAC_SHA1().sign_string(
        [
          'POST',
          utils.special_encode(service_url),
          utils.special_encode(
            OAUTH_PARAM_KEYS.map(
              key => `${key}=${utils.special_encode(params[key])}`
            )
              .sort()
              .join('&')
          ),
        ].join('&'),
        'secret'
      );

      signature.should.equal(expected);
    });
  });

  describe('delete', () => {
    it('should be able to delete a result given an id', next => {
      this.provider.outcome_service.send_delete_result((err, result) => {
        should.not.exist(err);
        result.should.equal(true);
        next();
      });
    });
  });
});

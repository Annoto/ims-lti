const should = require('should');

const shared = require('./shared');
const lti = require('../');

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

  describe('request headers', () => {
    const sendAndCaptureHeaders = callback => {
      let headers;
      let body_length = 0;
      this.server.once('request', req => {
        headers = req.headers;
        req.on('data', chunk => (body_length += chunk.length));
      });
      this.provider.outcome_service.send_replace_result(0.5, (err, result) => {
        should.not.exist(err);
        result.should.equal(true);
        callback(headers, body_length);
      });
    };

    it('should send a User-Agent naming the library and its version', next => {
      sendAndCaptureHeaders(headers => {
        should(headers).have.property(
          'user-agent',
          `Annoto-LTI/${lti.version}`
        );
        next();
      });
    });

    it('should sign only the OAuth parameters, not the User-Agent', next => {
      sendAndCaptureHeaders(headers => {
        const signed = headers.authorization
          .split(',')
          .map(param => param.split('=')[0]);
        signed.should.eql([
          'OAuth realm',
          'oauth_version',
          'oauth_nonce',
          'oauth_timestamp',
          'oauth_consumer_key',
          'oauth_body_hash',
          'oauth_signature_method',
          'oauth_signature',
        ]);
        next();
      });
    });

    it('should keep sending the XML Content-Type', next => {
      sendAndCaptureHeaders(headers => {
        should(headers).have.property('content-type', 'application/xml');
        next();
      });
    });

    it('should keep sending the body length as Content-Length', next => {
      sendAndCaptureHeaders((headers, body_length) => {
        body_length.should.be.above(0);
        should(headers).have.property('content-length', String(body_length));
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

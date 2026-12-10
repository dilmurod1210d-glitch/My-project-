# Runs $LIB/core/tts/tts_zh.py (edge-tts) with an SSL context that also trusts the CA in SSL_CERT_FILE (needed behind a TLS-terminating proxy).
import os, sys, ssl, runpy
LIB = os.environ['LIB']
ca = os.environ.get('SSL_CERT_FILE')
if ca:
    import certifi, edge_tts.communicate as C
    ctx = ssl.create_default_context(cafile=certifi.where()); ctx.load_verify_locations(ca); C.SSL_CTX = ctx
sys.argv = [os.path.join(LIB, 'core/tts/tts_zh.py')] + sys.argv[1:]
sys.path.insert(0, LIB)
runpy.run_path(sys.argv[0], run_name='__main__')

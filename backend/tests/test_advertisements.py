import pytest

from upsc_platform.advertisements import classify_advertisement


@pytest.mark.parametrize("headline,text", [
    ("ADVERTISEMENT", "Public notice"),
    ("Admissions open for classes", "Register now and start preparing."),
    ("Big sale this weekend", "Get 30% off. Call now to order."),
    ("प्रवेश खुले हैं", "अभी पंजीकरण करें और अपनी सीट सुरक्षित करें।"),
])
def test_clear_advertisements_are_flagged(headline, text):
    assert classify_advertisement(headline, text)["is_advertisement"] is True


@pytest.mark.parametrize("headline,text", [
    ("Government opens admissions for rural students", "The ministry said admissions open next month."),
    ("Regulator investigates misleading advertisements", "Officials discussed a special offer in court."),
    ("RBI reports inflation outlook", "The governor outlined monetary policy."),
    ("सरकार ने प्रवेश की घोषणा की", "मंत्रालय ने प्रवेश की प्रक्रिया पर जानकारी दी।"),
])
def test_news_or_single_signal_is_retained(headline, text):
    assert classify_advertisement(headline, text)["is_advertisement"] is False

import uuid
import re
from datetime import datetime


def process_speech(text, language='en-US'):
    """
    Process speech text and return structured result
    
    Args:
        text: Raw speech text
        language: Language code
        
    Returns:
        dict: Processed result with text, language, and timestamp
    """
    # Basic text processing
    processed_text = text.strip()
    
    # Remove extra whitespace
    processed_text = re.sub(r'\s+', ' ', processed_text)
    
    # Capitalize first letter of sentences
    processed_text = processed_text.capitalize()
    
    # Add period if not present
    if processed_text and processed_text[-1] not in '.!?':
        processed_text += '.'
    
    return {
        'original_text': text,
        'processed_text': processed_text,
        'language': language,
        'timestamp': datetime.utcnow().isoformat()
    }


def create_session(patient_name):
    """
    Create a new communication session
    
    Args:
        patient_name: Name of the patient
        
    Returns:
        str: Unique session ID
    """
    session_id = str(uuid.uuid4())[:8].upper()
    return session_id


def join_session(session_id, guardian_name):
    """
    Join an existing session as a guardian
    
    Args:
        session_id: ID of the session to join
        guardian_name: Name of the guardian
        
    Returns:
        dict: Result with success status and message
    """
    return {
        'success': True,
        'session_id': session_id,
        'guardian_name': guardian_name,
        'message': f'Joined session {session_id} as {guardian_name}'
    }


def send_message(session_id, sender, message):
    """
    Send a message to a session
    
    Args:
        session_id: ID of the session
        sender: Name of the sender
        message: Message content
        
    Returns:
        dict: Result with message details
    """
    return {
        'success': True,
        'session_id': session_id,
        'sender': sender,
        'message': message,
        'timestamp': datetime.utcnow().isoformat()
    }


def validate_session_id(session_id):
    """
    Validate session ID format
    
    Args:
        session_id: Session ID to validate
        
    Returns:
        bool: True if valid, False otherwise
    """
    if not session_id or len(session_id) < 6:
        return False
    
    # Check if session ID contains only alphanumeric characters
    return session_id.isalnum()
